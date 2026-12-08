import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import {erroDe, log} from "../../lib/log";
import type {ResultadoCurtida} from "../../types/atividade";
import type {
  ComentarioCurtidaRepository,
  OrigemComentario,
} from "../interfaces/comentario-curtida.repository";

const COLECAO = "comentariocurtida";
const COLECAO_DA_ORIGEM: Record<OrigemComentario, string> = {
  post: "userspostcomentario",
  atividade: "atividadecomentario",
};
const LOTE = 100;
const RODADAS_LIMPEZA = 50;

const idValido = (id: string): boolean => Boolean(id) && !id.includes("/");

const contador = (valor: unknown): number =>
  typeof valor === "number" && Number.isFinite(valor) && valor > 0 ? Math.floor(valor) : 0;

const idCurtida = (origem: OrigemComentario, comentarioId: string, usuarioId: string): string =>
  `${origem}_${comentarioId}_${usuarioId}`;

const ehOrigem = (valor: unknown): valor is OrigemComentario =>
  valor === "post" || valor === "atividade";

export class FirestoreComentarioCurtidaRepository implements ComentarioCurtidaRepository {
  async curtir(
    origem: OrigemComentario,
    comentarioId: string,
    usuarioId: string,
  ): Promise<ResultadoCurtida> {
    if (!idValido(comentarioId) || !idValido(usuarioId)) return {tipo: "ausente"};
    const ref = firestore.collection(COLECAO_DA_ORIGEM[origem]).doc(comentarioId);
    const curtidaRef = firestore
      .collection(COLECAO)
      .doc(idCurtida(origem, comentarioId, usuarioId));
    return firestore.runTransaction(async (tx): Promise<ResultadoCurtida> => {
      const [comentario, curtida] = await Promise.all([tx.get(ref), tx.get(curtidaRef)]);
      if (!comentario.exists) return {tipo: "ausente"};
      const atual = contador(comentario.get("totalCurtidas"));
      if (curtida.exists) return {tipo: "ok", mudou: false, totalCurtidas: atual};
      tx.update(ref, {totalCurtidas: atual + 1});
      tx.create(curtidaRef, {
        origem,
        comentarioId,
        usuarioId,
        createdAt: FieldValue.serverTimestamp(),
      });
      return {tipo: "ok", mudou: true, totalCurtidas: atual + 1};
    });
  }

  async descurtir(
    origem: OrigemComentario,
    comentarioId: string,
    usuarioId: string,
  ): Promise<ResultadoCurtida> {
    if (!idValido(comentarioId) || !idValido(usuarioId)) return {tipo: "ausente"};
    const ref = firestore.collection(COLECAO_DA_ORIGEM[origem]).doc(comentarioId);
    const curtidaRef = firestore
      .collection(COLECAO)
      .doc(idCurtida(origem, comentarioId, usuarioId));
    return firestore.runTransaction(async (tx): Promise<ResultadoCurtida> => {
      const [comentario, curtida] = await Promise.all([tx.get(ref), tx.get(curtidaRef)]);
      if (!comentario.exists) {
        if (curtida.exists) tx.delete(curtidaRef);
        return {tipo: "ausente"};
      }
      const atual = contador(comentario.get("totalCurtidas"));
      if (!curtida.exists) return {tipo: "ok", mudou: false, totalCurtidas: atual};
      const total = Math.max(0, atual - 1);
      tx.update(ref, {totalCurtidas: total});
      tx.delete(curtidaRef);
      return {tipo: "ok", mudou: true, totalCurtidas: total};
    });
  }

  async curtidasDe(
    origem: OrigemComentario,
    usuarioId: string,
    comentarioIds: string[],
  ): Promise<Set<string>> {
    const ids = [...new Set(comentarioIds)].filter(idValido);
    const curtidas = new Set<string>();
    if (!idValido(usuarioId)) return curtidas;
    for (let i = 0; i < ids.length; i += LOTE) {
      const fatia = ids.slice(i, i + LOTE);
      if (fatia.length === 0) continue;
      const snaps = await firestore.getAll(
        ...fatia.map((id) => firestore.collection(COLECAO).doc(idCurtida(origem, id, usuarioId))),
      );
      snaps.forEach((snap, indice) => {
        if (snap.exists) curtidas.add(fatia[indice]);
      });
    }
    return curtidas;
  }

  async apagarDoComentario(origem: OrigemComentario, comentarioId: string): Promise<void> {
    if (!idValido(comentarioId)) return;
    for (let rodada = 0; rodada < RODADAS_LIMPEZA; rodada += 1) {
      const snap = await firestore
        .collection(COLECAO)
        .where("comentarioId", "==", comentarioId)
        .limit(LOTE)
        .get();
      const daOrigem = snap.docs.filter((doc) => doc.get("origem") === origem);
      if (daOrigem.length > 0) {
        const lote = firestore.batch();
        daOrigem.forEach((doc) => lote.delete(doc.ref));
        await lote.commit();
      }
      if (snap.size < LOTE || daOrigem.length === 0) return;
    }
  }

  async limparPorUsuario(usuarioId: string): Promise<void> {
    if (!idValido(usuarioId)) return;
    const vistos = new Set<string>();
    for (let rodada = 0; rodada < RODADAS_LIMPEZA; rodada += 1) {
      const snap = await firestore
        .collection(COLECAO)
        .where("usuarioId", "==", usuarioId)
        .limit(LOTE)
        .get();
      const novos = snap.docs.filter((doc) => !vistos.has(doc.id));
      if (novos.length === 0) return;
      for (const doc of novos) {
        vistos.add(doc.id);
        const origem = doc.get("origem");
        const comentarioId = String(doc.get("comentarioId") ?? "");
        try {
          if (ehOrigem(origem)) {
            await this.descurtir(origem, comentarioId, usuarioId);
          } else {
            await doc.ref.delete();
          }
        } catch (error) {
          log.warn("ComentarioCurtida", "Falha ao desfazer curtida na exclusão", {
            usuarioId,
            curtidaId: doc.id,
            ...erroDe(error),
          });
        }
      }
      if (snap.size < LOTE) return;
    }
  }
}
