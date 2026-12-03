import type {DocumentSnapshot, Query} from "firebase-admin/firestore";
import {FieldValue, Timestamp} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import {ehRelacao, patchEncerramento, STATUS_VIVOS} from "../../lib/vinculo-mochilinha";
import type {
  PapelVinculo,
  RelacaoPendente,
  ResultadoAceiteVinculo,
  StatusVinculoMochilinha,
  VinculoMochilinha,
  VinculoMochilinhaCreate,
  VinculoMochilinhaPatch,
} from "../../types/vinculo-mochilinha";
import type {VinculoMochilinhaRepository} from "../interfaces/vinculo-mochilinha.repository";
import {toIso, toIsoOrNull} from "./mapper";

const COLECAO = "vinculosmochilinha";
/** Teto do operador `in` do Firestore. */
const CHUNK_IN = 30;
const STATUS: StatusVinculoMochilinha[] = ["pendente", "ativo", "recusado", "encerrado"];

const emChunks = <T>(itens: T[], tamanho: number): T[][] => {
  const saida: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) {
    saida.push(itens.slice(i, i + tamanho));
  }
  return saida;
};

const normalizarStatus = (valor: unknown): StatusVinculoMochilinha =>
  STATUS.includes(valor as StatusVinculoMochilinha) ?
    (valor as StatusVinculoMochilinha) :
    "encerrado";

const normalizarPendente = (valor: unknown): RelacaoPendente | null => {
  if (!valor || typeof valor !== "object") {
    return null;
  }
  const bruto = valor as Record<string, unknown>;
  if (!ehRelacao(bruto.relacao) || typeof bruto.propostaPor !== "string") {
    return null;
  }
  return {relacao: bruto.relacao, propostaPor: bruto.propostaPor};
};

const toVinculo = (snap: DocumentSnapshot): VinculoMochilinha => {
  const data = snap.data() ?? {};
  return {
    id: snap.id,
    mochilinhaId: String(data.mochilinhaId ?? ""),
    pilotoId: String(data.pilotoId ?? ""),
    relacao: ehRelacao(data.relacao) ? data.relacao : "outra",
    relacaoPendente: normalizarPendente(data.relacaoPendente),
    status: normalizarStatus(data.status),
    encerradoPor: typeof data.encerradoPor === "string" ? data.encerradoPor : null,
    recusadoEm: toIsoOrNull(data.recusadoEm),
    aceitoEm: toIsoOrNull(data.aceitoEm),
    encerradoEm: toIsoOrNull(data.encerradoEm),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
};

const CAMPOS_DATA = ["recusadoEm", "aceitoEm", "encerradoEm"] as const;

/** ISO do domínio → Timestamp; `updatedAt` sempre do servidor. */
const paraFirestore = (patch: VinculoMochilinhaPatch): Record<string, unknown> => {
  const saida: Record<string, unknown> = {...patch};
  for (const campo of CAMPOS_DATA) {
    const valor = patch[campo];
    if (typeof valor === "string") {
      saida[campo] = Timestamp.fromDate(new Date(valor));
    }
  }
  saida.updatedAt = FieldValue.serverTimestamp();
  return saida;
};

const maisRecentePrimeiro = (a: VinculoMochilinha, b: VinculoMochilinha): number =>
  b.createdAt.localeCompare(a.createdAt);

const filtrarStatus = (
  consulta: Query,
  status?: StatusVinculoMochilinha[],
): Query => {
  if (!status || status.length === 0) {
    return consulta;
  }
  if (status.length === 1) {
    return consulta.where("status", "==", status[0]);
  }
  return consulta.where("status", "in", status);
};

export class FirestoreVinculoMochilinhaRepository implements VinculoMochilinhaRepository {
  async criar(dados: VinculoMochilinhaCreate): Promise<VinculoMochilinha> {
    const ref = firestore.collection(COLECAO).doc();
    await ref.set({
      id: ref.id,
      mochilinhaId: dados.mochilinhaId,
      pilotoId: dados.pilotoId,
      relacao: dados.relacao,
      relacaoPendente: null,
      status: "pendente",
      encerradoPor: null,
      recusadoEm: null,
      aceitoEm: null,
      encerradoEm: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return toVinculo(await ref.get());
  }

  async buscarPorId(id: string): Promise<VinculoMochilinha | null> {
    if (!id || id.includes("/")) {
      return null;
    }
    const snap = await firestore.collection(COLECAO).doc(id).get();
    return snap.exists ? toVinculo(snap) : null;
  }

  private async listarPorCampo(
    campo: "mochilinhaId" | "pilotoId",
    uid: string,
    status?: StatusVinculoMochilinha[],
  ): Promise<VinculoMochilinha[]> {
    if (!uid) {
      return [];
    }
    const consulta = filtrarStatus(
      firestore.collection(COLECAO).where(campo, "==", uid),
      status,
    );
    const snap = await consulta.get();
    return snap.docs.map(toVinculo).sort(maisRecentePrimeiro);
  }

  listarPorMochilinha(
    uid: string,
    status?: StatusVinculoMochilinha[],
  ): Promise<VinculoMochilinha[]> {
    return this.listarPorCampo("mochilinhaId", uid, status);
  }

  listarPorPiloto(
    uid: string,
    status?: StatusVinculoMochilinha[],
  ): Promise<VinculoMochilinha[]> {
    return this.listarPorCampo("pilotoId", uid, status);
  }

  async listarPorUsuario(
    uid: string,
    status?: StatusVinculoMochilinha[],
  ): Promise<VinculoMochilinha[]> {
    const [comoMochilinha, comoPiloto] = await Promise.all([
      this.listarPorMochilinha(uid, status),
      this.listarPorPiloto(uid, status),
    ]);
    return [...comoMochilinha, ...comoPiloto].sort(maisRecentePrimeiro);
  }

  async atualizar(
    id: string,
    patch: VinculoMochilinhaPatch,
    statusEsperado: StatusVinculoMochilinha[],
  ): Promise<VinculoMochilinha | null> {
    if (!id || id.includes("/")) {
      return null;
    }
    const ref = firestore.collection(COLECAO).doc(id);
    const gravou = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        return false;
      }
      if (!statusEsperado.includes(normalizarStatus(snap.get("status")))) {
        return false;
      }
      tx.update(ref, paraFirestore(patch));
      return true;
    });
    if (!gravou) {
      return null;
    }
    return toVinculo(await ref.get());
  }

  async aceitar(id: string, agoraIso: string): Promise<ResultadoAceiteVinculo> {
    if (!id || id.includes("/")) {
      return {ok: false, motivo: "ausente"};
    }
    const ref = firestore.collection(COLECAO).doc(id);
    const resultado = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        return {ok: false as const, motivo: "ausente" as const};
      }
      const atual = toVinculo(snap);
      if (atual.status !== "pendente") {
        return {ok: false as const, motivo: "status" as const};
      }
      const vivos = await tx.get(
        firestore
          .collection(COLECAO)
          .where("mochilinhaId", "==", atual.mochilinhaId)
          .where("status", "in", [...STATUS_VIVOS]),
      );
      const outros = vivos.docs.filter((doc) => doc.id !== id).map(toVinculo);
      if (outros.some((v) => v.status === "ativo")) {
        return {ok: false as const, motivo: "ja_ativo" as const};
      }
      tx.update(ref, paraFirestore({status: "ativo", aceitoEm: agoraIso}));
      const encerrar = paraFirestore(patchEncerramento(atual.mochilinhaId, agoraIso));
      for (const outro of outros) {
        tx.update(firestore.collection(COLECAO).doc(outro.id), encerrar);
      }
      return {ok: true as const, encerrados: outros};
    });
    if (!resultado.ok) {
      return resultado;
    }
    return {
      ok: true,
      vinculo: toVinculo(await ref.get()),
      encerrados: resultado.encerrados,
    };
  }

  async ativoEntre(uidA: string, uidB: string): Promise<VinculoMochilinha | null> {
    if (!uidA || !uidB || uidA === uidB) {
      return null;
    }
    const [ab, ba] = await Promise.all([
      firestore.collection(COLECAO)
        .where("mochilinhaId", "==", uidA)
        .where("status", "==", "ativo")
        .get(),
      firestore.collection(COLECAO)
        .where("mochilinhaId", "==", uidB)
        .where("status", "==", "ativo")
        .get(),
    ]);
    const achado = ab.docs.map(toVinculo).find((v) => v.pilotoId === uidB) ??
      ba.docs.map(toVinculo).find((v) => v.pilotoId === uidA);
    return achado ?? null;
  }

  async ativosDe(uids: string[]): Promise<VinculoMochilinha[]> {
    const unicos = [...new Set(uids)].filter(Boolean);
    if (unicos.length === 0) {
      return [];
    }
    const porId = new Map<string, VinculoMochilinha>();
    for (const chunk of emChunks(unicos, CHUNK_IN)) {
      const [comoMochilinha, comoPiloto] = await Promise.all([
        firestore.collection(COLECAO)
          .where("mochilinhaId", "in", chunk)
          .where("status", "==", "ativo")
          .get(),
        firestore.collection(COLECAO)
          .where("pilotoId", "in", chunk)
          .where("status", "==", "ativo")
          .get(),
      ]);
      for (const doc of [...comoMochilinha.docs, ...comoPiloto.docs]) {
        porId.set(doc.id, toVinculo(doc));
      }
    }
    return [...porId.values()].sort(maisRecentePrimeiro);
  }

  async encerrarDoUsuario(
    uid: string,
    agoraIso: string,
    papel?: PapelVinculo,
  ): Promise<VinculoMochilinha[]> {
    if (!uid) {
      return [];
    }
    const vivos = [...STATUS_VIVOS];
    let lista: VinculoMochilinha[];
    if (papel === "mochilinha") {
      lista = await this.listarPorMochilinha(uid, vivos);
    } else if (papel === "piloto") {
      lista = await this.listarPorPiloto(uid, vivos);
    } else {
      lista = await this.listarPorUsuario(uid, vivos);
    }
    if (lista.length === 0) {
      return [];
    }
    const patch = paraFirestore(patchEncerramento(uid, agoraIso));
    for (const chunk of emChunks(lista, 400)) {
      const batch = firestore.batch();
      chunk.forEach((vinculo) => {
        batch.update(firestore.collection(COLECAO).doc(vinculo.id), patch);
      });
      await batch.commit();
    }
    return lista;
  }
}
