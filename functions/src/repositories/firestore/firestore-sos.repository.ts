import type {DocumentSnapshot} from "firebase-admin/firestore";
import {FieldValue, Timestamp} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import {ehTipoSos} from "../../lib/sos";
import type {PosicaoSos, Sos, SosCreate, SosResposta} from "../../types/sos";
import type {SosRepository, SosRespostaRepository} from "../interfaces/sos.repository";
import {toIso, toIsoOrNull} from "./mapper";

const COLECAO = "rolessos";
const COLECAO_RESPOSTA = "rolessosresposta";
/** Teto do operador `in` do Firestore. */
const CHUNK_IN = 30;
const LOTE_ESCRITA = 400;

const numeroOuNull = (valor: unknown): number | null =>
  typeof valor === "number" && Number.isFinite(valor) ? valor : null;

const toSos = (snap: DocumentSnapshot): Sos => {
  const data = snap.data() ?? {};
  return {
    id: snap.id,
    roleId: String(data.roleId ?? ""),
    usuarioId: String(data.usuarioId ?? ""),
    tipo: ehTipoSos(data.tipo) ? data.tipo : "outro",
    mensagem: typeof data.mensagem === "string" ? data.mensagem : "",
    lat: numeroOuNull(data.lat),
    lng: numeroOuNull(data.lng),
    precisaoM: numeroOuNull(data.precisaoM),
    localizacaoEm: toIsoOrNull(data.localizacaoEm),
    status: data.status === "resolvido" ? "resolvido" : "aberto",
    resolvidoPor: typeof data.resolvidoPor === "string" ? data.resolvidoPor : null,
    resolvidoEm: toIsoOrNull(data.resolvidoEm),
    ultimoEnvioEm: toIso(data.ultimoEnvioEm ?? data.createdAt),
    envios: typeof data.envios === "number" && data.envios > 0 ? data.envios : 1,
    createdAt: toIso(data.createdAt),
  };
};

const toResposta = (snap: DocumentSnapshot): SosResposta => {
  const data = snap.data() ?? {};
  return {
    id: snap.id,
    sosId: String(data.sosId ?? ""),
    roleId: String(data.roleId ?? ""),
    usuarioId: String(data.usuarioId ?? ""),
    tipo: "indo",
    createdAt: toIso(data.createdAt),
  };
};

const camposPosicao = (posicao: PosicaoSos | null): Record<string, unknown> =>
  posicao ?
    {
      lat: posicao.lat,
      lng: posicao.lng,
      precisaoM: posicao.precisaoM,
      localizacaoEm: posicao.em ?
        Timestamp.fromDate(new Date(posicao.em)) :
        FieldValue.serverTimestamp(),
    } :
    {lat: null, lng: null, precisaoM: null, localizacaoEm: null};

const idValido = (id: string): boolean => Boolean(id) && !id.includes("/");

export class FirestoreSosRepository implements SosRepository {
  async criar(dados: SosCreate): Promise<Sos> {
    const ref = firestore.collection(COLECAO).doc();
    await ref.set({
      id: ref.id,
      roleId: dados.roleId,
      usuarioId: dados.usuarioId,
      tipo: dados.tipo,
      mensagem: dados.mensagem,
      ...camposPosicao(dados.posicao),
      status: "aberto",
      resolvidoPor: null,
      resolvidoEm: null,
      envios: 1,
      ultimoEnvioEm: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    });
    return toSos(await ref.get());
  }

  async buscarPorId(id: string): Promise<Sos | null> {
    if (!idValido(id)) return null;
    const snap = await firestore.collection(COLECAO).doc(id).get();
    return snap.exists ? toSos(snap) : null;
  }

  async listarDoUsuarioNoRole(roleId: string, usuarioId: string): Promise<Sos[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("roleId", "==", roleId)
      .where("usuarioId", "==", usuarioId)
      .get();
    return snap.docs.map(toSos);
  }

  async listarDoRole(
    roleId: string,
    status: "aberto" | "resolvido",
    limite: number,
  ): Promise<Sos[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("roleId", "==", roleId)
      .where("status", "==", status)
      .orderBy("createdAt", "desc")
      .limit(limite)
      .get();
    return snap.docs.map(toSos);
  }

  async registrarReenvio(id: string, posicao: PosicaoSos | null): Promise<Sos | null> {
    if (!idValido(id)) return null;
    const ref = firestore.collection(COLECAO).doc(id);
    const snap = await ref.get();
    if (!snap.exists) return null;
    await ref.update({
      ...(posicao ? camposPosicao(posicao) : {}),
      envios: FieldValue.increment(1),
      ultimoEnvioEm: FieldValue.serverTimestamp(),
    });
    return toSos(await ref.get());
  }

  async resolver(
    id: string,
    por: string | null,
  ): Promise<{sos: Sos; mudou: boolean} | null> {
    if (!idValido(id)) return null;
    const ref = firestore.collection(COLECAO).doc(id);
    const mudou = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return null;
      if (snap.data()?.status === "resolvido") return false;
      tx.update(ref, {
        status: "resolvido",
        resolvidoPor: por,
        resolvidoEm: FieldValue.serverTimestamp(),
      });
      return true;
    });
    if (mudou === null) return null;
    return {sos: toSos(await ref.get()), mudou};
  }

  async resolverAbertosDoRole(roleId: string): Promise<number> {
    const snap = await firestore
      .collection(COLECAO)
      .where("roleId", "==", roleId)
      .where("status", "==", "aberto")
      .get();
    for (let i = 0; i < snap.docs.length; i += LOTE_ESCRITA) {
      const batch = firestore.batch();
      for (const doc of snap.docs.slice(i, i + LOTE_ESCRITA)) {
        batch.update(doc.ref, {
          status: "resolvido",
          resolvidoPor: null,
          resolvidoEm: Timestamp.now(),
        });
      }
      await batch.commit();
    }
    return snap.size;
  }

  async apagarCoordenadasDoRole(roleId: string): Promise<number> {
    const snap = await firestore.collection(COLECAO).where("roleId", "==", roleId).get();
    const comPosicao = snap.docs.filter((doc) => {
      const data = doc.data();
      return data.lat !== null && data.lat !== undefined;
    });
    for (let i = 0; i < comPosicao.length; i += LOTE_ESCRITA) {
      const batch = firestore.batch();
      for (const doc of comPosicao.slice(i, i + LOTE_ESCRITA)) {
        batch.update(doc.ref, {lat: null, lng: null, precisaoM: null});
      }
      await batch.commit();
    }
    return comPosicao.length;
  }
}

export class FirestoreSosRespostaRepository implements SosRespostaRepository {
  async registrarIndo(
    sos: Pick<Sos, "id" | "roleId">,
    usuarioId: string,
  ): Promise<{resposta: SosResposta; criada: boolean}> {
    const ref = firestore.collection(COLECAO_RESPOSTA).doc(`${sos.id}_${usuarioId}`);
    const criada = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) return false;
      tx.set(ref, {
        id: ref.id,
        sosId: sos.id,
        roleId: sos.roleId,
        usuarioId,
        tipo: "indo",
        createdAt: FieldValue.serverTimestamp(),
      });
      return true;
    });
    return {resposta: toResposta(await ref.get()), criada};
  }

  async listarDosSos(sosIds: string[]): Promise<Map<string, SosResposta[]>> {
    const saida = new Map<string, SosResposta[]>();
    const ids = [...new Set(sosIds.filter(idValido))];
    for (let i = 0; i < ids.length; i += CHUNK_IN) {
      const snap = await firestore
        .collection(COLECAO_RESPOSTA)
        .where("sosId", "in", ids.slice(i, i + CHUNK_IN))
        .get();
      for (const doc of snap.docs) {
        const resposta = toResposta(doc);
        const lista = saida.get(resposta.sosId) ?? [];
        lista.push(resposta);
        saida.set(resposta.sosId, lista);
      }
    }
    for (const lista of saida.values()) {
      lista.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }
    return saida;
  }
}
