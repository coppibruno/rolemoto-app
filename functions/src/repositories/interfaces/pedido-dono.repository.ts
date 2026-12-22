import type {
  PedidoDono,
  PedidoDonoNovo,
  StatusPedidoDono,
  TipoPedidoDono,
} from "../../types/pedido-dono";

export interface PedidoDonoRepository {
  criar(dados: PedidoDonoNovo): Promise<PedidoDono>;
  buscarPorId(id: string): Promise<PedidoDono | null>;
  /** Pedido pendente do usuário para o item (um só por item). */
  buscarPendente(
    usuarioId: string,
    tipo: TipoPedidoDono,
    itemId: string,
  ): Promise<PedidoDono | null>;
  listarPorStatus(status: StatusPedidoDono, limite: number): Promise<PedidoDono[]>;
  listarPendentesDoItem(tipo: TipoPedidoDono, itemId: string): Promise<PedidoDono[]>;
  contarPendentes(): Promise<number>;
  decidir(
    id: string,
    status: "aprovado" | "recusado",
    decididoPor: string,
    motivo: string | null,
  ): Promise<void>;
}
