import {FieldValue} from "firebase-admin/firestore";
import {adminStorage, firestore} from "../../lib/firebase-admin";
import {
  RETENCAO_DOCS_MS,
  RETENCAO_FOTO_MS,
  RETENCAO_OCULTOS_MS,
} from "../../lib/relampago";
import type {
  PosicaoUsuario,
  ReacaoRelampago,
  Relampago,
  RelampagoCriar,
  TipoReacaoRelampago,
} from "../../types/relampago";
import type {RelampagoRepository} from "../interfaces/relampago.repository";
import {apagarPorCampo} from "./apagar-por-campo";

const COL = "relampagos";
const COL_REACAO = "relampagosreacoes";
const COL_POSICAO = "usuariosposicao";
const BUCKET = "rolemoto-bc47f.firebasestorage.app";

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v ? v : undefined;
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const lista = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

const paraRelampago = (id: string, d: FirebaseFirestore.DocumentData): Relampago => ({
  id,
  criadorId: String(d.criadorId ?? ""),
  lat: num(d.lat),
  lng: num(d.lng),
  geohash: String(d.geohash ?? ""),
  ...(str(d.frase) ? {frase: str(d.frase)} : {}),
  ...(str(d.descricao) ? {descricao: str(d.descricao)} : {}),
  ...(str(d.fotoUrl) ? {fotoUrl: str(d.fotoUrl)} : {}),
  marcados: lista(d.marcados),
  criadoEm: String(d.criadoEm ?? ""),
  expiraEm: String(d.expiraEm ?? ""),
  renovacoes: num(d.renovacoes),
  ...(str(d.encerradoEm) ? {encerradoEm: str(d.encerradoEm)} : {}),
  qtdIndo: num(d.qtdIndo),
  qtdCheguei: num(d.qtdCheguei),
  denuncias: num(d.denuncias),
  denunciantes: lista(d.denunciantes),
  oculto: d.oculto === true,
  ...(str(d.ocultoEm) ? {ocultoEm: str(d.ocultoEm)} : {}),
  ...(str(d.pushEnviadoEm) ? {pushEnviadoEm: str(d.pushEnviadoEm)} : {}),
});

const paraReacao = (d: FirebaseFirestore.DocumentData): ReacaoRelampago => ({
  relampagoId: String(d.relampagoId ?? ""),
  uid: String(d.uid ?? ""),
  tipo: d.tipo === "cheguei" ? "cheguei" : "indo",
  criadoEm: String(d.criadoEm ?? ""),
  ...(str(d.expiraIndoEm) ? {expiraIndoEm: str(d.expiraIndoEm)} : {}),
});

const paraPosicao = (uid: string, d: FirebaseFirestore.DocumentData): PosicaoUsuario => ({
  uid,
  lat: num(d.lat),
  lng: num(d.lng),
  geohash: String(d.geohash ?? ""),
  atualizadoEm: String(d.atualizadoEm ?? ""),
  ...(typeof d.avisar === "boolean" ? {avisar: d.avisar} : {}),
  ...(str(d.pushDia) ? {pushDia: str(d.pushDia)} : {}),
  ...(typeof d.pushQtd === "number" ? {pushQtd: d.pushQtd} : {}),
  ...(Array.isArray(d.pushCriadores) ? {pushCriadores: lista(d.pushCriadores)} : {}),
});

const semUndefined = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export class FirestoreRelampagoRepository implements RelampagoRepository {
  async criar(dados: RelampagoCriar): Promise<Relampago> {
    const ref = firestore.collection(COL).doc();
    const doc = semUndefined({
      ...dados,
      renovacoes: 0,
      qtdIndo: 0,
      qtdCheguei: 0,
      denuncias: 0,
      denunciantes: [],
      oculto: false,
    });
    await ref.set(doc);
    return paraRelampago(ref.id, doc);
  }

  async buscarPorId(id: string): Promise<Relampago | null> {
    const snap = await firestore.collection(COL).doc(id).get();
    return snap.exists ? paraRelampago(snap.id, snap.data() ?? {}) : null;
  }

  async listarPorCriador(uid: string): Promise<Relampago[]> {
    const snap = await firestore.collection(COL).where("criadorId", "==", uid).get();
    return snap.docs.map((d) => paraRelampago(d.id, d.data()));
  }

  async listarNaoExpirados(agoraIso: string): Promise<Relampago[]> {
    const snap = await firestore.collection(COL).where("expiraEm", ">", agoraIso).get();
    return snap.docs.map((d) => paraRelampago(d.id, d.data()));
  }

  async atualizar(id: string, parcial: Partial<Relampago>): Promise<void> {
    const {id: _ignorado, ...resto} = parcial;
    void _ignorado;
    await firestore.collection(COL).doc(id).update(semUndefined(resto));
  }

  async reagir(
    id: string,
    uid: string,
    tipo: TipoReacaoRelampago,
    agoraIso: string,
    expiraIndoEm?: string,
  ) {
    const refRel = firestore.collection(COL).doc(id);
    const refReacao = firestore.collection(COL_REACAO).doc(`${id}_${uid}`);
    return firestore.runTransaction(async (tx) => {
      const [rel, antiga] = await Promise.all([tx.get(refRel), tx.get(refReacao)]);
      const atual = rel.data() ?? {};
      const anterior: TipoReacaoRelampago | null = antiga.exists ?
        (antiga.data()?.tipo === "cheguei" ? "cheguei" : "indo") :
        null;
      let qtdIndo = num(atual.qtdIndo);
      let qtdCheguei = num(atual.qtdCheguei);
      if (anterior === "indo") qtdIndo = Math.max(0, qtdIndo - 1);
      if (anterior === "cheguei") qtdCheguei = Math.max(0, qtdCheguei - 1);
      if (tipo === "indo") qtdIndo += 1;
      else qtdCheguei += 1;
      tx.set(refReacao, semUndefined({
        relampagoId: id,
        uid,
        tipo,
        criadoEm: agoraIso,
        expiraIndoEm: tipo === "indo" ? expiraIndoEm : undefined,
      }));
      tx.update(refRel, {qtdIndo, qtdCheguei});
      return {qtdIndo, qtdCheguei, anterior};
    });
  }

  async removerReacao(id: string, uid: string): Promise<boolean> {
    const refRel = firestore.collection(COL).doc(id);
    const refReacao = firestore.collection(COL_REACAO).doc(`${id}_${uid}`);
    return firestore.runTransaction(async (tx) => {
      const [rel, reacao] = await Promise.all([tx.get(refRel), tx.get(refReacao)]);
      if (!reacao.exists) return false;
      const campo = reacao.data()?.tipo === "cheguei" ? "qtdCheguei" : "qtdIndo";
      tx.delete(refReacao);
      if (rel.exists) {
        tx.update(refRel, {[campo]: Math.max(0, num(rel.data()?.[campo]) - 1)});
      }
      return true;
    });
  }

  async listarReacoes(id: string): Promise<ReacaoRelampago[]> {
    const snap = await firestore.collection(COL_REACAO).where("relampagoId", "==", id).get();
    return snap.docs.map((d) => paraReacao(d.data()));
  }

  async denunciar(id: string, uid: string, limite: number, agoraIso: string) {
    const ref = firestore.collection(COL).doc(id);
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return null;
      const dados = snap.data() ?? {};
      const denunciantes = lista(dados.denunciantes);
      const oculto = dados.oculto === true;
      if (denunciantes.includes(uid)) return {novo: false, oculto, recemOculto: false};
      denunciantes.push(uid);
      const vaiOcultar = !oculto && denunciantes.length >= limite;
      tx.update(ref, {
        denunciantes,
        denuncias: denunciantes.length,
        ...(vaiOcultar ? {oculto: true, ocultoEm: agoraIso} : {}),
      });
      return {novo: true, oculto: oculto || vaiOcultar, recemOculto: vaiOcultar};
    });
  }

  async sairDaMarcacao(id: string, uid: string): Promise<boolean> {
    const ref = firestore.collection(COL).doc(id);
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return false;
      const marcados = lista(snap.data()?.marcados);
      if (!marcados.includes(uid)) return false;
      tx.update(ref, {marcados: marcados.filter((m) => m !== uid)});
      tx.delete(firestore.collection(COL_REACAO).doc(`${id}_${uid}`));
      return true;
    });
  }

  async buscarPosicao(uid: string): Promise<PosicaoUsuario | null> {
    const snap = await firestore.collection(COL_POSICAO).doc(uid).get();
    return snap.exists ? paraPosicao(uid, snap.data() ?? {}) : null;
  }

  async gravarPosicao(p: PosicaoUsuario): Promise<void> {
    await firestore.collection(COL_POSICAO).doc(p.uid).set({
      lat: p.lat,
      lng: p.lng,
      geohash: p.geohash,
      atualizadoEm: p.atualizadoEm,
    }, {merge: true});
  }

  async definirAviso(uid: string, avisar: boolean, agoraIso: string): Promise<void> {
    await firestore.collection(COL_POSICAO).doc(uid).set(
      {avisar, ...(avisar ? {} : {atualizadoEm: agoraIso})},
      {merge: true},
    );
  }

  async listarPosicoesPorPrefixos(prefixos: string[], desdeIso: string) {
    const snaps = await Promise.all(prefixos.map((p) =>
      firestore.collection(COL_POSICAO)
        .where("geohash", ">=", p)
        .where("geohash", "<", `${p}~`)
        .get()));
    const porUid = new Map<string, PosicaoUsuario>();
    for (const snap of snaps) {
      for (const d of snap.docs) {
        const pos = paraPosicao(d.id, d.data());
        if (pos.geohash && pos.atualizadoEm >= desdeIso) porUid.set(pos.uid, pos);
      }
    }
    return [...porUid.values()];
  }

  async registrarPush(uids: string[], dia: string, criadorId: string): Promise<void> {
    await Promise.all(uids.map((uid) =>
      firestore.runTransaction(async (tx) => {
        const ref = firestore.collection(COL_POSICAO).doc(uid);
        const snap = await tx.get(ref);
        const d = snap.data() ?? {};
        const mesmoDia = d.pushDia === dia;
        tx.set(ref, {
          pushDia: dia,
          pushQtd: (mesmoDia ? num(d.pushQtd) : 0) + 1,
          pushCriadores: [...new Set([...(mesmoDia ? lista(d.pushCriadores) : []), criadorId])],
        }, {merge: true});
      })));
  }

  async limpar(agora: number) {
    let fotos = 0;
    let docs = 0;
    const snap = await firestore.collection(COL).get();
    for (const d of snap.docs) {
      const r = paraRelampago(d.id, d.data());
      const fim = Math.min(
        Date.parse(r.expiraEm) || 0,
        r.encerradoEm ? Date.parse(r.encerradoEm) || Infinity : Infinity,
      );
      if (r.fotoUrl && agora - fim > RETENCAO_FOTO_MS) {
        await adminStorage.bucket(BUCKET).file(`relampagos/${r.id}/foto.jpg`)
          .delete({ignoreNotFound: true}).catch(() => undefined);
        await d.ref.update({fotoUrl: FieldValue.delete()});
        fotos += 1;
      }
      // Pin escondido por denúncia fica mais tempo, só para a moderação.
      const retencao = r.oculto ? RETENCAO_OCULTOS_MS : RETENCAO_DOCS_MS;
      if (agora - fim > retencao) {
        const reacoes = await firestore.collection(COL_REACAO)
          .where("relampagoId", "==", r.id).get();
        await Promise.all(reacoes.docs.map((x) => x.ref.delete()));
        await d.ref.delete();
        docs += 1;
      }
    }
    const velhas = await firestore.collection(COL_POSICAO)
      .where("atualizadoEm", "<", new Date(agora - RETENCAO_DOCS_MS).toISOString()).get();
    await Promise.all(velhas.docs.map((x) => x.ref.delete()));
    return {fotos, docs, posicoes: velhas.size};
  }

  async limparPorUsuario(uid: string): Promise<void> {
    await firestore.collection(COL_POSICAO).doc(uid).delete();
    await apagarPorCampo(COL_REACAO, "uid", uid);
    await apagarPorCampo(COL, "criadorId", uid);
  }
}
