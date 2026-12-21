import type { ItemRankingPublico } from "@/types/ranking-publico";

export type Medalha = "diamante" | "ouro" | "bronze";

const POR_POSICAO: Medalha[] = ["diamante", "ouro", "bronze"];

/**
 * Diamante, ouro e bronze para o 1º, 2º e 3º. Empate no número (duas pessoas com o mesmo
 * valor) não ganha medalha: só leva quem tem um valor só seu.
 */
export const medalhasDoRanking = (itens: ItemRankingPublico[]): Map<string, Medalha> => {
  const repeticoes = new Map<number, number>();
  for (const i of itens) repeticoes.set(i.valor, (repeticoes.get(i.valor) ?? 0) + 1);
  const saida = new Map<string, Medalha>();
  for (const i of itens) {
    const medalha = POR_POSICAO[i.posicao - 1];
    if (medalha && repeticoes.get(i.valor) === 1) saida.set(i.uid, medalha);
  }
  return saida;
};
