/**
 * SPEC 091 AP6/AP7 — pedido para virar dono de um negócio ou evento, ou para
 * mudar o endereço de um negócio. Coleção `pedidosDono`.
 */

export type TipoPedidoDono = "local" | "servico" | "evento" | "endereco";

export const TIPOS_PEDIDO_DONO: readonly TipoPedidoDono[] = [
  "local",
  "servico",
  "evento",
  "endereco",
];

export type StatusPedidoDono = "pendente" | "aprovado" | "recusado";

/** Novo endereço pedido pelo dono (tipo `endereco`). */
export type DadosEnderecoPedido = {
  endereco: string;
  lat: number;
  lng: number;
};

export interface PedidoDono {
  id: string;
  tipo: TipoPedidoDono;
  /** Local, serviço ou evento. */
  itemId: string;
  usuarioId: string;
  status: StatusPedidoDono;
  criadoEm: string;
  decididoPor: string | null;
  decididoEm: string | null;
  motivo: string | null;
  /** Só no tipo `endereco`. */
  dados: DadosEnderecoPedido | null;
}

export type PedidoDonoNovo = {
  tipo: TipoPedidoDono;
  itemId: string;
  usuarioId: string;
  dados: DadosEnderecoPedido | null;
};
