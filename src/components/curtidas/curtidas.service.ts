import { api } from "@/lib/api";
import type { PaginaCurtidas } from "@/types/atividade";

export const curtidasService = {
  /** Quem curtiu o item do Início (foto = `foto_{postId}`), mais recentes primeiro. */
  pagina: (atividadeId: string, cursor: string | null) => {
    const base = `/atividades/${encodeURIComponent(atividadeId)}/curtidas`;
    return api<PaginaCurtidas>(
      cursor ? `${base}?cursor=${encodeURIComponent(cursor)}` : base,
    );
  },
};
