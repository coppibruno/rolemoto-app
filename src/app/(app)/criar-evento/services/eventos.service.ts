import { api } from "@/lib/api";
import type { Evento, EventoPublicacao } from "@/types/evento";

/** Edição: o clube organizador e a série não mudam. */
export type EventoEdicao = Omit<EventoPublicacao, "motoclubeId" | "cupomEvento"> & {
  cupomEvento?: { ofertaId: string } | null;
};

export const eventosService = {
  criar: (dados: EventoPublicacao) =>
    api<Evento>("/eventos", {
      method: "POST",
      body: JSON.stringify(dados),
    }),

  atualizar: (id: string, dados: EventoEdicao) =>
    api<Evento>(`/eventos/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(dados),
    }),
};
