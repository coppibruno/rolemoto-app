import {
  canvasParaPng,
  carregarImagemRemota,
  carregarLogo,
  desenharCobrindo,
  ellipsize,
  fonte,
  nomeArquivoPng,
  preencherCaixa,
  quebrar,
} from "@/lib/canvas-share";
import { arteDeEvento, type ArteStory } from "@/lib/compartilhar/arte-story";
import type { DadosImagemEvento, TomChip } from "@/lib/evento/imagem-share-evento";

const LARGURA = 1080;
const ALTURA = 1920;
const MARGEM = 72;
const LARGURA_UTIL = LARGURA - MARGEM * 2;
/** Faixas que o Instagram cobre no story (perfil em cima, resposta embaixo). */
const ZONA_TOPO = 180;
const ZONA_BASE = 240;

const COR = {
  fundo: "#121316",
  cartao: "rgba(31, 31, 35, 0.92)",
  texto: "#e3e2e6",
  muted: "#e2bfb0",
  laranja: "#ff6b00",
  pessego: "#ffb693",
  ciano: "#00daf3",
  escuro: "#1b0a00",
};

const ESTILO_CHIP: Record<TomChip, { fundo: string; texto: string }> = {
  tipo: { fundo: "rgba(255, 107, 0, 0.9)", texto: "#ffffff" },
  tempo: { fundo: "rgba(0, 218, 243, 0.18)", texto: COR.ciano },
  acesso: { fundo: "rgba(255, 255, 255, 0.14)", texto: COR.texto },
  alerta: { fundo: "rgba(255, 84, 73, 0.9)", texto: "#ffffff" },
};

export const nomeArquivoShareEvento = (titulo: string): string =>
  nomeArquivoPng(titulo, "evento");

/** Nome do arquivo da arte de story de qualquer tipo (SPEC 094 CP5). */
export const nomeArquivoArteStory = (arte: ArteStory): string =>
  nomeArquivoPng(arte.nomeArquivo, "compartilhar");

const prepararFontes = async () => {
  if (!document.fonts?.load) return;
  await Promise.all([
    document.fonts.load(fonte(800, 92, "barlow")),
    document.fonts.load(fonte(700, 26, "barlow")),
    document.fonts.load(fonte(600, 34, "jakarta")),
    document.fonts.load(fonte(500, 26, "jakarta")),
  ]);
};

type Bloco = {
  rotulo: string;
  linhas: string[];
  sub: string | null;
  altura: number;
};

const PAD_BLOCO = 28;
const ALTURA_LINHA_BLOCO = 44;

const medirBloco = (
  ctx: CanvasRenderingContext2D,
  rotulo: string,
  valor: string,
  sub: string | null,
): Bloco => {
  ctx.font = fonte(600, 34, "jakarta");
  const linhas = quebrar(ctx, valor, LARGURA_UTIL - PAD_BLOCO * 2, 2);
  ctx.font = fonte(500, 26, "jakarta");
  const subCurto = sub ? ellipsize(ctx, sub, LARGURA_UTIL - PAD_BLOCO * 2) : null;
  const altura =
    PAD_BLOCO + 26 + 14 + linhas.length * ALTURA_LINHA_BLOCO + (subCurto ? 38 : 0) + PAD_BLOCO - 6;
  return { rotulo, linhas, sub: subCurto, altura };
};

const desenharBloco = (ctx: CanvasRenderingContext2D, bloco: Bloco, y: number) => {
  ctx.fillStyle = COR.cartao;
  preencherCaixa(ctx, MARGEM, y, LARGURA_UTIL, bloco.altura, 24);
  ctx.fillStyle = COR.laranja;
  preencherCaixa(ctx, MARGEM, y, 8, bloco.altura, 4);

  ctx.textBaseline = "top";
  ctx.fillStyle = COR.pessego;
  ctx.font = fonte(700, 26, "barlow");
  ctx.fillText(bloco.rotulo, MARGEM + PAD_BLOCO, y + PAD_BLOCO);

  let yTexto = y + PAD_BLOCO + 26 + 14;
  ctx.fillStyle = COR.texto;
  ctx.font = fonte(600, 34, "jakarta");
  for (const linha of bloco.linhas) {
    ctx.fillText(linha, MARGEM + PAD_BLOCO, yTexto);
    yTexto += ALTURA_LINHA_BLOCO;
  }
  if (bloco.sub) {
    ctx.fillStyle = COR.muted;
    ctx.font = fonte(500, 26, "jakarta");
    ctx.fillText(bloco.sub, MARGEM + PAD_BLOCO, yTexto + 2);
  }
};

const desenharChips = (
  ctx: CanvasRenderingContext2D,
  chips: { texto: string; tom: TomChip }[],
  y: number,
) => {
  ctx.font = fonte(700, 26, "barlow");
  ctx.textBaseline = "middle";
  let x = MARGEM;
  for (const chip of chips) {
    const largura = ctx.measureText(chip.texto).width + 40;
    if (x + largura > MARGEM + LARGURA_UTIL) break;
    const estilo = ESTILO_CHIP[chip.tom];
    ctx.fillStyle = estilo.fundo;
    preencherCaixa(ctx, x, y, largura, 52, 26);
    ctx.fillStyle = estilo.texto;
    ctx.fillText(chip.texto, x + 20, y + 27);
    x += largura + 12;
  }
};

/** Fundo: foto de capa com degradê até a cor do app; sem foto, brilho laranja da marca. */
const desenharFundo = (
  ctx: CanvasRenderingContext2D,
  capa: HTMLImageElement | null,
  yTexto: number,
) => {
  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, LARGURA, ALTURA);

  const fimFoto = Math.min(ALTURA, yTexto + 200);
  if (capa) {
    // SPEC 091 AP10 (Q24): flyer inteiro sobre fundo desfocado da própria imagem.
    ctx.save();
    ctx.filter = "blur(40px)";
    desenharCobrindo(ctx, capa, -40, -40, LARGURA + 80, fimFoto + 80);
    ctx.restore();
    const alturaUtil = Math.max(1, yTexto - 120);
    const escala = Math.min(LARGURA / capa.naturalWidth, alturaUtil / capa.naturalHeight);
    const w = capa.naturalWidth * escala;
    const h = capa.naturalHeight * escala;
    ctx.drawImage(capa, (LARGURA - w) / 2, (alturaUtil - h) / 2 + 60, w, h);
  } else {
    const brilho = ctx.createRadialGradient(LARGURA * 0.7, 360, 40, LARGURA * 0.7, 360, 900);
    brilho.addColorStop(0, "rgba(255, 107, 0, 0.45)");
    brilho.addColorStop(1, "rgba(255, 107, 0, 0)");
    ctx.fillStyle = brilho;
    ctx.fillRect(0, 0, LARGURA, fimFoto);
  }

  const inicioDegrade = Math.max(0, yTexto - 520);
  const degrade = ctx.createLinearGradient(0, inicioDegrade, 0, fimFoto);
  degrade.addColorStop(0, "rgba(18, 19, 22, 0)");
  degrade.addColorStop(0.55, "rgba(18, 19, 22, 0.82)");
  degrade.addColorStop(1, COR.fundo);
  ctx.fillStyle = degrade;
  ctx.fillRect(0, inicioDegrade, LARGURA, fimFoto - inicioDegrade);

  const topo = ctx.createLinearGradient(0, 0, 0, 420);
  topo.addColorStop(0, "rgba(0, 0, 0, 0.6)");
  topo.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = topo;
  ctx.fillRect(0, 0, LARGURA, 420);

  ctx.fillStyle = COR.laranja;
  ctx.fillRect(0, 0, LARGURA, 12);
};

/** Arte 1080×1920 (story do Instagram) do convite de um evento. */
export const gerarImagemShareEvento = (dados: DadosImagemEvento): Promise<Blob> =>
  gerarImagemStory(arteDeEvento(dados));

/**
 * Arte 1080×1920 de story para qualquer conteúdo com capa (SPEC 094 CP5):
 * capa inteira sobre o fundo desfocado, selos, título, blocos e o link no rodapé.
 * `aoFaltarCapa`: a arte saiu sem a foto porque ela não baixou a tempo.
 */
export const gerarImagemStory = async (arte: ArteStory, aoFaltarCapa?: () => void): Promise<Blob> => {
  const [, logo, capa] = await Promise.all([
    prepararFontes(),
    carregarLogo(),
    carregarImagemRemota(arte.capaUrl),
  ]);
  if (!capa && arte.capaUrl.trim()) aoFaltarCapa?.();
  const textos = arte;

  const canvas = document.createElement("canvas");
  canvas.width = LARGURA;
  canvas.height = ALTURA;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível");

  // Monta de baixo para cima: rodapé fixo, blocos, título e selos acima.
  const alturaRodape = 168;
  const yRodape = ALTURA - ZONA_BASE - alturaRodape;

  const blocos = textos.blocos.map((b) => medirBloco(ctx, b.rotulo, b.valor, b.sub));
  const gapBloco = 16;
  const alturaBlocos =
    blocos.reduce((t, b) => t + b.altura, 0) + gapBloco * Math.max(0, blocos.length - 1);
  const yBlocos = yRodape - 44 - alturaBlocos;

  ctx.font = fonte(800, 92, "barlow");
  const linhasTitulo = quebrar(ctx, textos.titulo, LARGURA_UTIL, 3);
  const alturaLinhaTitulo = 96;
  const yTitulo = yBlocos - 36 - linhasTitulo.length * alturaLinhaTitulo;
  const yChips = yTitulo - 24 - 52;

  desenharFundo(ctx, capa, yChips);

  if (logo) {
    const alturaLogo = 84;
    const larguraLogo = Math.min(LARGURA_UTIL, (logo.width / logo.height) * alturaLogo);
    ctx.drawImage(logo, MARGEM, ZONA_TOPO, larguraLogo, alturaLogo);
  }

  desenharChips(ctx, textos.chips, yChips);

  ctx.textBaseline = "top";
  ctx.fillStyle = COR.texto;
  ctx.font = fonte(800, 92, "barlow");
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 18;
  linhasTitulo.forEach((linha, i) => {
    ctx.fillText(linha, MARGEM, yTitulo + i * alturaLinhaTitulo);
  });
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;

  let y = yBlocos;
  for (const bloco of blocos) {
    desenharBloco(ctx, bloco, y);
    y += bloco.altura + gapBloco;
  }

  ctx.fillStyle = COR.laranja;
  preencherCaixa(ctx, MARGEM, yRodape, LARGURA_UTIL, alturaRodape, 28);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = COR.escuro;
  ctx.font = fonte(800, 44, "barlow");
  ctx.fillText("BORA? CONFIRA NO ROLÊ MOTO", LARGURA / 2, yRodape + 34);
  ctx.font = fonte(600, 32, "jakarta");
  ctx.fillText(ellipsize(ctx, textos.link, LARGURA_UTIL - 48), LARGURA / 2, yRodape + 96);
  ctx.textAlign = "left";

  return canvasParaPng(canvas);
};
