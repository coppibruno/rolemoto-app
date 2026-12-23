/**
 * SPEC 095 PF4 — endereço das versões menores. O servidor grava
 * `versoes/{largura}/{caminho}` com o mesmo token da original
 * (`functions/src/lib/versoes-foto.ts`), então basta trocar o caminho na URL.
 */
export type TamanhoFoto = "mini" | "media" | "original";

const LARGURA = { mini: 320, media: 960 } as const;

/** Pastas que têm versões; repete a lista do servidor. */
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

const MARCA = "/o/";

/** `null` quando não há versão (foto de fora, prévia local, pasta sem versão). */
export const versaoFoto = (url: string, tamanho: TamanhoFoto): string | null => {
  if (tamanho === "original" || !/^https?:/.test(url)) return null;
  const inicio = url.indexOf(MARCA);
  const fim = url.indexOf("?", inicio);
  if (inicio < 0 || fim < 0 || !url.slice(fim).includes("token=")) return null;
  let caminho: string;
  try {
    caminho = decodeURIComponent(url.slice(inicio + MARCA.length, fim));
  } catch {
    return null;
  }
  if (!PASTAS.some((pasta) => caminho.startsWith(pasta))) return null;
  const versao = encodeURIComponent(`versoes/${LARGURA[tamanho]}/${caminho}`);
  return `${url.slice(0, inicio + MARCA.length)}${versao}${url.slice(fim)}`;
};

/** Versões que ainda não existem: não pede de novo enquanto o app estiver aberto. */
const semVersao = new Set<string>();

export const marcarSemVersao = (versao: string): void => {
  semVersao.add(versao);
};

/** O endereço a pedir: a versão ou, se ela não existe, a original. */
export const enderecoFoto = (url: string, tamanho: TamanhoFoto): string => {
  const versao = versaoFoto(url, tamanho);
  return versao && !semVersao.has(versao) ? versao : url;
};
