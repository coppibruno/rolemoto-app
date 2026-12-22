export const JANELA_TOQUE_FOTO_MS = 300;

export type AcaoToqueFoto = "curtir" | "agendar-abrir" | "manter";

/**
 * SPEC 092 AM16 (Q8): o toque duplo da foto só curte quem a API deixa curtir.
 * Foto com a marca de um motoclube recusa quem é de fora (403): para essa pessoa o
 * segundo toque não mostra coração nem chama a API; a abertura já agendada segue.
 */
export const acaoDoToqueFoto = (p: {
  agora: number;
  ultimo: number;
  podeCurtir: boolean;
  janelaMs?: number;
}): AcaoToqueFoto => {
  const duplo = p.agora - p.ultimo < (p.janelaMs ?? JANELA_TOQUE_FOTO_MS);
  if (!duplo) return "agendar-abrir";
  return p.podeCurtir ? "curtir" : "manter";
};
