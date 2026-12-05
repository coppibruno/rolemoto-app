type CliqueLike = {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

type LinkLike = {
  href: string;
  target?: string | null;
  hasDownload: boolean;
};

/**
 * `true` se o clique num link vai disparar uma navegação do roteador para
 * outra tela do app (mesma origem, outro caminho, sem nova aba/download).
 */
export const cliqueNavegaParaOutraTela = (
  clique: CliqueLike,
  link: LinkLike,
  atual: { origin: string; pathname: string },
): boolean => {
  if (clique.button !== 0) return false;
  if (clique.metaKey || clique.ctrlKey || clique.shiftKey || clique.altKey) return false;
  if (link.hasDownload) return false;
  if (link.target && link.target !== "_self") return false;
  let destino: URL;
  try {
    destino = new URL(link.href, atual.origin);
  } catch {
    return false;
  }
  if (destino.origin !== atual.origin) return false;
  return destino.pathname !== atual.pathname;
};
