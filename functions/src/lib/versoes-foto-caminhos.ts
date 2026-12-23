/** SPEC 095 PF4 — caminhos das versões (sem dependências: o teste do app confere daqui). */
export const LARGURAS = [320, 960] as const;
export type LarguraVersao = (typeof LARGURAS)[number];

const RAIZ = "versoes";
/** Conversa do marketplace e relâmpago ficam de fora: são privados e de vida curta. */
const PASTAS = [
  "avatars/",
  "roles/capas/",
  "eventos/capas/",
  "locais/fachadas/",
  "avaliacoes/",
  "stories/",
  "telemetria/",
  "motoclubes/",
  "posts/",
  "marketplace/anuncios/",
];
export const caminhoVersao = (original: string, largura: LarguraVersao): string =>
  `${RAIZ}/${largura}/${original}`;

export const temVersoes = (caminho: string): boolean =>
  PASTAS.some((pasta) => caminho.startsWith(pasta));
