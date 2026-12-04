import { api } from "@/lib/api";
import type {
  ConquistaAdmin,
  ConquistaCatalogo,
  ConquistaMinha,
  RankingConquista,
} from "@/types/conquista";

const resumo = ({ id, nome, tipo }: ConquistaCatalogo): ConquistaMinha => ({
  id,
  nome,
  tipo: tipo ?? "pino",
});

export const rankingService = {
  listarMeusPinos: async (): Promise<ConquistaMinha[]> =>
    (await api<{ itens: ConquistaMinha[] }>("/conquistas/minhas")).itens ?? [],

  /** Admin vê também os arquivados. */
  listarTodosPinos: async (): Promise<ConquistaMinha[]> =>
    ((await api<{ itens: ConquistaAdmin[] }>("/conquistas/admin")).itens ?? []).map(resumo),

  /** Pinos e trechos ativos, para mostrar o que ainda dá para fazer (SPEC 077). */
  listarCatalogo: async (): Promise<ConquistaMinha[]> =>
    (
      (await api<{ itens: ConquistaCatalogo[] }>("/conquistas?tipos=pino,trecho")).itens ?? []
    ).map(resumo),

  placar: (conquistaId: string) =>
    api<RankingConquista>(`/conquistas/${encodeURIComponent(conquistaId)}/ranking`),
};
