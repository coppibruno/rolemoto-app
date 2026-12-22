import type {DocumentSnapshot} from "firebase-admin/firestore";
import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import type {
  DadosEnderecoPedido,
  PedidoDono,
  PedidoDonoNovo,
  StatusPedidoDono,
  TipoPedidoDono,
} from "../../types/pedido-dono";
import {TIPOS_PEDIDO_DONO} from "../../types/pedido-dono";
import type {PedidoDonoRepository} from "../interfaces/pedido-dono.repository";
import {toIso, toIsoOrNull} from "./mapper";

const COLECAO = "pedidosDono";
const LIMITE_POR_ITEM = 50;

const lerStatus = (valor: unknown): StatusPedidoDono =>
  valor === "aprovado" || valor === "recusado" ? valor : "pendente";

const lerTipo = (valor: unknown): TipoPedidoDono =>
  (TIPOS_PEDIDO_DONO as readonly unknown[]).includes(valor) ?
    valor as TipoPedidoDono :
    "local";

const lerDados = (valor: unknown): DadosEnderecoPedido | null => {
  if (!valor || typeof valor !== "object") return null;
  const o = valor as Record<string, unknown>;
  if (typeof o.endereco !== "string" || typeof o.lat !== "number" || typeof o.lng !== "number") {
    return null;
  }
  return {endereco: o.endereco, lat: o.lat, lng: o.lng};
};

const toPedido = (snap: DocumentSnapshot): PedidoDono => {
  const data = snap.data() ?? {};
  return {
    id: snap.id,
    tipo: lerTipo(data.tipo),
    itemId: String(data.itemId ?? ""),
    usuarioId: String(data.usuarioId ?? ""),
    status: lerStatus(data.status),
    criadoEm: toIso(data.criadoEm),
    decididoPor: typeof data.decididoPor === "string" ? data.decididoPor : null,
    decididoEm: toIsoOrNull(data.decididoEm),
    motivo: typeof data.motivo === "string" && data.motivo ? data.motivo : null,
    dados: lerDados(data.dados),
  };
};

export class FirestorePedidoDonoRepository implements PedidoDonoRepository {
  async criar(dados: PedidoDonoNovo): Promise<PedidoDono> {
    const ref = await firestore.collection(COLECAO).add({
      tipo: dados.tipo,
      itemId: dados.itemId,
      usuarioId: dados.usuarioId,
      status: "pendente",
      criadoEm: FieldValue.serverTimestamp(),
      decididoPor: null,
      decididoEm: null,
      motivo: null,
      dados: dados.dados,
    });
    return toPedido(await ref.get());
  }

  async buscarPorId(id: string): Promise<PedidoDono | null> {
    const snap = await firestore.collection(COLECAO).doc(id).get();
    return snap.exists ? toPedido(snap) : null;
  }

  async buscarPendente(
    usuarioId: string,
    tipo: TipoPedidoDono,
    itemId: string,
  ): Promise<PedidoDono | null> {
    const snap = await firestore
      .collection(COLECAO)
      .where("usuarioId", "==", usuarioId)
      .where("itemId", "==", itemId)
      .where("status", "==", "pendente")
      .limit(10)
      .get();
    const achado = snap.docs.map(toPedido).find((p) => p.tipo === tipo);
    return achado ?? null;
  }

  async listarPorStatus(status: StatusPedidoDono, limite: number): Promise<PedidoDono[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("status", "==", status)
      .orderBy("criadoEm", "desc")
      .limit(limite)
      .get();
    return snap.docs.map(toPedido);
  }

  async listarPendentesDoItem(tipo: TipoPedidoDono, itemId: string): Promise<PedidoDono[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("itemId", "==", itemId)
      .where("status", "==", "pendente")
      .limit(LIMITE_POR_ITEM)
      .get();
    return snap.docs.map(toPedido).filter((p) => p.tipo === tipo);
  }

  async contarPendentes(): Promise<number> {
    const agregado = await firestore
      .collection(COLECAO)
      .where("status", "==", "pendente")
      .count()
      .get();
    return agregado.data().count;
  }

  async decidir(
    id: string,
    status: "aprovado" | "recusado",
    decididoPor: string,
    motivo: string | null,
  ): Promise<void> {
    await firestore.collection(COLECAO).doc(id).update({
      status,
      decididoPor,
      decididoEm: FieldValue.serverTimestamp(),
      motivo,
    });
  }
}
