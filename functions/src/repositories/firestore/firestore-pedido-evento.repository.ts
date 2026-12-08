import type {DocumentSnapshot} from "firebase-admin/firestore";
import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import {toIso} from "./mapper";

/**
 * Pedido para entrar num evento fechado ou "membros + pedidos" (coleção
 * `pedidosevento`, id `{uid}_{eventoId}`). Aceito vira inscrição em
 * `usersevento` e o pedido some; recusado fica, para não pedir de novo.
 */
export type StatusPedidoEvento = "pendente" | "recusado";

export type PedidoEvento = {
  id: string;
  usuarioId: string;
  eventoId: string;
  status: StatusPedidoEvento;
  createdAt: string;
  decididoEm: string | null;
};

const COLECAO = "pedidosevento";
const LIMITE_POR_EVENTO = 300;

export const idPedidoEvento = (usuarioId: string, eventoId: string): string =>
  `${usuarioId}_${eventoId}`;

const toPedido = (snap: DocumentSnapshot): PedidoEvento => {
  const data = snap.data() ?? {};
  return {
    id: snap.id,
    usuarioId: String(data.usuarioId ?? ""),
    eventoId: String(data.eventoId ?? ""),
    status: data.status === "recusado" ? "recusado" : "pendente",
    createdAt: toIso(data.createdAt),
    decididoEm: data.decididoEm ? toIso(data.decididoEm) : null,
  };
};

export class FirestorePedidoEventoRepository {
  async buscar(usuarioId: string, eventoId: string): Promise<PedidoEvento | null> {
    const snap = await firestore.collection(COLECAO).doc(idPedidoEvento(usuarioId, eventoId)).get();
    return snap.exists ? toPedido(snap) : null;
  }

  async criarPendente(usuarioId: string, eventoId: string): Promise<PedidoEvento> {
    const ref = firestore.collection(COLECAO).doc(idPedidoEvento(usuarioId, eventoId));
    await ref.set({
      usuarioId,
      eventoId,
      status: "pendente",
      createdAt: FieldValue.serverTimestamp(),
      decididoEm: null,
    });
    return toPedido(await ref.get());
  }

  async recusar(usuarioId: string, eventoId: string): Promise<void> {
    await firestore.collection(COLECAO).doc(idPedidoEvento(usuarioId, eventoId)).update({
      status: "recusado",
      decididoEm: FieldValue.serverTimestamp(),
    });
  }

  async remover(usuarioId: string, eventoId: string): Promise<void> {
    await firestore.collection(COLECAO).doc(idPedidoEvento(usuarioId, eventoId)).delete();
  }

  async listarDoUsuario(usuarioId: string): Promise<PedidoEvento[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("usuarioId", "==", usuarioId)
      .limit(LIMITE_POR_EVENTO)
      .get();
    return snap.docs.map(toPedido);
  }

  async listarPendentes(eventoId: string): Promise<PedidoEvento[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("eventoId", "==", eventoId)
      .limit(LIMITE_POR_EVENTO)
      .get();
    return snap.docs
      .map(toPedido)
      .filter((p) => p.status === "pendente")
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
}
