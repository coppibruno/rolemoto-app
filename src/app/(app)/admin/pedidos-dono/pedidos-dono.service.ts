import { api } from "@/lib/api";
import type {
  DadosEnderecoPedido,
  ItemPedidoDono,
  StatusPedidoDono,
  TipoPedidoDono,
} from "@/types/pedido-dono";

/** Pedido do usuário (botão "É o meu negócio", "Este evento é seu?", "Mudar endereço"). */
export const pedidoDonoService = {
  pedir: (tipo: TipoPedidoDono, itemId: string, dados?: DadosEnderecoPedido) =>
    api<{ id: string; status: StatusPedidoDono }>("/pedidos-dono", {
      method: "POST",
      body: JSON.stringify({ tipo, itemId, ...(dados ? { dados } : {}) }),
    }),
};

/** `/admin/pedidos-dono` (só admin). */
export const pedidosDonoAdminService = {
  listar: (status: StatusPedidoDono) =>
    api<{ itens: ItemPedidoDono[] }>(`/admin/pedidos-dono?status=${status}`),

  contagem: () => api<{ pendentes: number }>("/admin/pedidos-dono/contagem"),

  decidir: (id: string, aprovar: boolean, motivo?: string) =>
    api<ItemPedidoDono>(`/admin/pedidos-dono/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify({ aprovar, ...(motivo ? { motivo } : {}) }),
    }),
};
