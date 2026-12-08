import type { ComentarioPost } from "@/types/post-foto";

export type Conversa = { raiz: ComentarioPost; respostas: ComentarioPost[] };

/**
 * Recebe do mais novo para o mais antigo (ordem da API) e devolve as conversas
 * do mais antigo ao mais novo, com as respostas sob o comentário raiz.
 * Resposta cuja raiz não está carregada (página anterior ou apagada) aparece
 * solta, com a menção a quem respondeu.
 */
export const agruparConversas = (itens: ComentarioPost[]): Conversa[] => {
  const cronologico = [...itens].reverse();
  const ids = new Set(cronologico.map((c) => c.id));
  const respostasDe = new Map<string, ComentarioPost[]>();
  const raizes: ComentarioPost[] = [];
  for (const c of cronologico) {
    const raizId = c.respostaA?.id;
    if (raizId && raizId !== c.id && ids.has(raizId)) {
      respostasDe.set(raizId, [...(respostasDe.get(raizId) ?? []), c]);
    } else {
      raizes.push(c);
    }
  }
  return raizes.map((raiz) => ({ raiz, respostas: respostasDe.get(raiz.id) ?? [] }));
};
