import { api } from "@/lib/api";
import type { AnexoAviso, EstadoChatClube, MensagemClube } from "@/types/motoclube";
import type { PessoaMin } from "@/types/motoclube";

const base = (clubeId: string) => `/clubes/${encodeURIComponent(clubeId)}/chat`;

export type PaginaChat = { itens: MensagemClube[]; proximoCursor: string | null };

/** SPEC 086 — `/clubes/:clubeId/chat`. */
export const clubeChatService = {
  estado: (clubeId: string) => api<EstadoChatClube>(base(clubeId)),

  mensagens: (clubeId: string, antes: string | null = null) =>
    api<PaginaChat>(
      `${base(clubeId)}/mensagens${antes ? `?antes=${encodeURIComponent(antes)}` : ""}`,
    ),

  enviar: (
    clubeId: string,
    dados: { tipo: "normal" | "aviso"; texto: string; anexo?: { tipo: "role" | "evento"; id: string } },
  ) =>
    api<{ id: string; criadaEm: string }>(`${base(clubeId)}/mensagens`, {
      method: "POST",
      body: JSON.stringify(dados),
    }),

  apagar: (clubeId: string, id: string) =>
    api<void>(`${base(clubeId)}/mensagens/${encodeURIComponent(id)}`, { method: "DELETE" }),

  ciente: (clubeId: string, id: string) =>
    api<{ ok: true }>(`${base(clubeId)}/mensagens/${encodeURIComponent(id)}/ciente`, {
      method: "POST",
    }),

  cientes: (clubeId: string, id: string) =>
    api<{ cientes: PessoaMin[]; pendentes: PessoaMin[] }>(
      `${base(clubeId)}/mensagens/${encodeURIComponent(id)}/cientes`,
    ),

  anexos: (clubeId: string) => api<{ itens: AnexoAviso[] }>(`${base(clubeId)}/anexos`),

  lido: (clubeId: string) => api<{ ok: true }>(`${base(clubeId)}/lido`, { method: "POST" }),

  silenciar: (clubeId: string, silenciado: boolean) =>
    api<{ silenciado: boolean }>(`${base(clubeId)}/silenciar`, {
      method: "PATCH",
      body: JSON.stringify({ silenciado }),
    }),
};
