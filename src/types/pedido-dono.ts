/** SPEC 091 AP6/AP7 — pedido de dono de negócio ou evento, e de mudança de endereço. */

export type TipoPedidoDono = "local" | "servico" | "evento" | "endereco";
export type StatusPedidoDono = "pendente" | "aprovado" | "recusado";

export type DadosEnderecoPedido = {
  endereco: string;
  lat: number;
  lng: number;
};

/** Item da fila `/admin/pedidos-dono`. */
export type ItemPedidoDono = {
  id: string;
  tipo: TipoPedidoDono;
  itemId: string;
  itemNome: string;
  usuarioId: string;
  status: StatusPedidoDono;
  criadoEm: string;
  motivo: string | null;
  dados: DadosEnderecoPedido | null;
  usuario: { uid: string; nome: string; apelido: string; fotoUrl: string } | null;
  organizador: { empresa: string; instagram: string | null } | null;
  /** Evento: o post que anunciou o evento (prova de que a pessoa é dona). */
  prova: { fonte: "motoclub" | "instagram"; urlOrigem: string } | null;
};
