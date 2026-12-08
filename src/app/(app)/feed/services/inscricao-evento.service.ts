import { api } from "@/lib/api";
import type { UsuarioEvento } from "@/types/usuario-evento";

export const inscricaoEventoService = {
  /** 201 = inscrito; 202 `{pedido}` = pedido enviado (evento fechado / membros + pedidos). */
  inscrever: (eventoId: string) =>
    api<UsuarioEvento | { pedido: { status: "pendente" } }>(`/eventos/${eventoId}/inscricao`, {
      method: "POST",
    }),

  buscar: (eventoId: string) =>
    api<UsuarioEvento>(`/eventos/${eventoId}/inscricao`),

  cancelar: (eventoId: string) =>
    api<void>(`/eventos/${eventoId}/inscricao`, { method: "DELETE" }),
};
