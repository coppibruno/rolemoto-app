import { canvasParaBlob } from "@/lib/canvas-para-blob";
import { versaoFoto } from "@/lib/versao-foto";

/** Peças de desenho em canvas para as imagens de compartilhar (story 1080×1920). */

export const fonte = (peso: number, tamanho: number, familia: "barlow" | "jakarta") => {
  const nome = familia === "barlow" ? "Barlow Condensed" : "Plus Jakarta Sans";
  return `${peso} ${tamanho}px "${nome}", sans-serif`;
};

export const ellipsize = (
  ctx: CanvasRenderingContext2D,
  texto: string,
  max: number,
): string => {
  if (ctx.measureText(texto).width <= max) return texto;
  let corte = texto;
  while (corte.length > 1 && ctx.measureText(`${corte}…`).width > max) {
    corte = corte.slice(0, -1);
  }
  return `${corte}…`;
};

export const quebrar = (
  ctx: CanvasRenderingContext2D,
  texto: string,
  max: number,
  maxLinhas: number,
): string[] => {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = "";

  for (const palavra of palavras) {
    const teste = atual ? `${atual} ${palavra}` : palavra;
    if (ctx.measureText(teste).width <= max) {
      atual = teste;
      continue;
    }
    if (atual) linhas.push(atual);
    atual =
      ctx.measureText(palavra).width <= max ? palavra : ellipsize(ctx, palavra, max);
  }
  if (atual) linhas.push(atual);
  if (linhas.length <= maxLinhas) return linhas;
  const cabeca = linhas.slice(0, maxLinhas - 1);
  const resto = linhas.slice(maxLinhas - 1).join(" ");
  return [...cabeca, ellipsize(ctx, resto, max)];
};

export const preencherCaixa = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => {
  const raio = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + raio, y);
  ctx.arcTo(x + w, y, x + w, y + h, raio);
  ctx.arcTo(x + w, y + h, x, y + h, raio);
  ctx.arcTo(x, y + h, x, y, raio);
  ctx.arcTo(x, y, x + w, y, raio);
  ctx.closePath();
  ctx.fill();
};

export const carregarLogo = (): Promise<HTMLCanvasElement | null> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const quadro = document.createElement("canvas");
      quadro.width = img.naturalWidth;
      quadro.height = img.naturalHeight;
      const g = quadro.getContext("2d");
      if (!g) {
        resolve(null);
        return;
      }
      g.drawImage(img, 0, 0);
      resolve(quadro);
    };
    img.onerror = () => resolve(null);
    img.src = "/logo-rolemoto.png";
  });

const TIMEOUT_IMAGEM_MS = 8000;

/**
 * SPEC 095 PF8: usa a cópia do celular quando ela serve. A resposta guardada pela tag
 * <img> pode ter vindo sem cabeçalho CORS; aí o fetch falha na hora e baixamos de novo.
 */
const baixarEmCors = async (url: string, signal: AbortSignal): Promise<Response> => {
  try {
    return await fetch(url, { mode: "cors", signal });
  } catch (erro) {
    if (signal.aborted) throw erro;
    return fetch(url, { mode: "cors", cache: "reload", signal });
  }
};

/**
 * Baixa uma imagem de outra origem sem "sujar" o canvas: fetch em CORS e desenho a partir
 * do blob (mesma origem). Tenta a versão média e cai para a original.
 * Falhou ou demorou → null (a arte segue sem a foto).
 */
export const carregarImagemRemota = async (
  url: string,
): Promise<HTMLImageElement | null> => {
  if (!url.trim()) return null;
  const controle = new AbortController();
  const timer = window.setTimeout(() => controle.abort(), TIMEOUT_IMAGEM_MS);
  try {
    const media = versaoFoto(url, "media");
    let resposta = media ? await baixarEmCors(media, controle.signal).catch(() => null) : null;
    if (!resposta?.ok) resposta = await baixarEmCors(url, controle.signal);
    if (!resposta.ok) return null;
    const blob = await resposta.blob();
    const objeto = URL.createObjectURL(blob);
    try {
      return await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = objeto;
      });
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(objeto), 0);
    }
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
};

/** Desenha a imagem cobrindo a área (como object-fit: cover). */
export const desenharCobrindo = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) => {
  const escala = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / escala;
  const sh = h / escala;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = (img.naturalHeight - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
};

export const canvasParaPng = async (canvas: HTMLCanvasElement): Promise<Blob> => {
  const blob = await canvasParaBlob(canvas, "image/png");
  if (!blob) throw new Error("Não foi possível gerar a imagem");
  return blob;
};

export const nomeArquivoPng = (titulo: string, padrao: string): string => {
  const base = titulo
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${base || padrao}.png`;
};
