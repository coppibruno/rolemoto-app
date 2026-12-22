import { api } from "@/lib/api";
import type { AcessoEvento, Evento, EventoPublicacao, TipoEvento } from "@/types/evento";

/** Edição: o clube organizador e a série não mudam. */
export type EventoEdicao = Omit<EventoPublicacao, "motoclubeId" | "cupomEvento"> & {
  cupomEvento?: { ofertaId: string } | null;
};

/** Rascunho lido do flyer (SPEC 091 AP10). Nada é publicado. */
export type RascunhoFlyer = {
  titulo: string;
  abertura: string | null;
  encerramento: string | null;
  tipo: TipoEvento | null;
  acesso: AcessoEvento | null;
  linkIngresso: string | null;
  lugar: string;
  cidade: string;
  uf: string;
  foraDoSul: boolean;
};

export type RespostaLerFlyer = {
  leituraId: string;
  rascunho: RascunhoFlyer;
  restantes: number;
};

export const eventosService = {
  lerFlyer: (dados: { imagemUrl: string; legenda?: string }) =>
    api<RespostaLerFlyer>("/eventos/ler-flyer", {
      method: "POST",
      body: JSON.stringify(dados),
    }),

  /** Medição: campos que a pessoa corrigiu antes de publicar. Falha não importa. */
  medirFlyer: (dados: { leituraId: string; camposCorrigidos: string[] }) =>
    api<void>("/eventos/ler-flyer/medicao", {
      method: "POST",
      body: JSON.stringify(dados),
    }).catch(() => undefined),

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
