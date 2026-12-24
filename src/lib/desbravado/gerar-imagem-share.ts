import { canvasParaPng, carregarLogo, fonte } from "@/lib/canvas-share";
import type { Coord } from "@/lib/mapa/tipos";
import {
  cortarPontas,
  textoPercentualEstado,
  ufsDoPlacar,
  textoPlacar,
  type DadosDesbravado,
  type Malha,
} from "./desbravado";

/** SPEC 082 (E2, Q11 + Q25) — pôster 9:16: contorno dos estados, cidades pintadas e traçados. */

const LARGURA = 1080;
const ALTURA = 1920;
const MARGEM = 72;

const COR = {
  fundo: "#0d0e11",
  cidade: "#1b1c21",
  contorno: "#2b2d34",
  pintada: "rgba(255, 107, 0, 0.38)",
  contornoPintada: "rgba(255, 107, 0, 0.75)",
  tracado: "#ff8a3d",
  texto: "#e3e2e6",
  muted: "#e2bfb0",
  laranja: "#ff6b00",
  estadoMini: "#5a5d68",
};

export type DadosImagemDesbravado = {
  dados: DadosDesbravado;
  malha: Malha;
  /** Link de convite impresso no rodapé (ex.: `rolemoto.com.br/i/bemvindo`). */
  link: string;
};

export const nomeArquivoShareDesbravado = (): string => "onde-ja-rodei.png";

type Caixa = { minLng: number; minLat: number; maxLng: number; maxLat: number };

const UFS_SUL = new Set(["SC", "PR", "RS"]);

/** A malha cobre o Brasil todo; o pôster padrão continua enquadrando o Sul. */
const caixaDoSul = (malha: Malha, soSul = true): Caixa => {
  const c = { minLng: 180, minLat: 90, maxLng: -180, maxLat: -90 };
  for (const m of malha.m) {
    if (soSul && !UFS_SUL.has(m[1])) continue;
    c.minLng = Math.min(c.minLng, m[2]);
    c.minLat = Math.min(c.minLat, m[3]);
    c.maxLng = Math.max(c.maxLng, m[4]);
    c.maxLat = Math.max(c.maxLat, m[5]);
  }
  return c;
};

/**
 * Quando a pessoa rodou pouco, o pôster aproxima da região rodada (com folga, e com um mínimo
 * para ainda dar contexto das cidades vizinhas). Rodou muito: mostra o Sul inteiro.
 */
export const caixaDoPoster = (malha: Malha, pintadas: ReadonlySet<string>): { caixa: Caixa; aproximado: boolean } => {
  const sul = caixaDoSul(malha);
  const alvo = malha.m.filter((m) => pintadas.has(m[0]));
  if (alvo.length === 0) return { caixa: sul, aproximado: false };
  let c = { minLng: 180, minLat: 90, maxLng: -180, maxLat: -90 };
  for (const m of alvo) {
    c = {
      minLng: Math.min(c.minLng, m[2]),
      minLat: Math.min(c.minLat, m[3]),
      maxLng: Math.max(c.maxLng, m[4]),
      maxLat: Math.max(c.maxLat, m[5]),
    };
  }
  // Folga de 30% e extensão mínima de ~1,6° × 1,6° (algumas cidades ao redor).
  const MIN = 1.6;
  const folgaLng = Math.max((c.maxLng - c.minLng) * 0.3, 0);
  const folgaLat = Math.max((c.maxLat - c.minLat) * 0.3, 0);
  let minLng = c.minLng - folgaLng, maxLng = c.maxLng + folgaLng;
  let minLat = c.minLat - folgaLat, maxLat = c.maxLat + folgaLat;
  if (maxLng - minLng < MIN) {
    const meio = (minLng + maxLng) / 2;
    minLng = meio - MIN / 2;
    maxLng = meio + MIN / 2;
  }
  if (maxLat - minLat < MIN) {
    const meio = (minLat + maxLat) / 2;
    minLat = meio - MIN / 2;
    maxLat = meio + MIN / 2;
  }
  const cobreLng = (maxLng - minLng) / (sul.maxLng - sul.minLng);
  const cobreLat = (maxLat - minLat) / (sul.maxLat - sul.minLat);
  if (cobreLng > 0.6 || cobreLat > 0.6) {
    // Rodou muito fora do Sul: mostra o Brasil para as cidades pintadas não ficarem de fora.
    const foraDoSul = alvo.some((m) => !UFS_SUL.has(m[1]));
    return { caixa: foraDoSul ? caixaDoSul(malha, false) : sul, aproximado: false };
  }
  return { caixa: { minLng, minLat, maxLng, maxLat }, aproximado: true };
};

/**
 * O minimapa mostra o Sul; quem também rodou fora dele vê o Brasil. Só os municípios do
 * recorte escolhido são desenhados, senão o resto da malha vaza por cima do pôster.
 */
export const minimapa = (malha: Malha, pintadas: ReadonlySet<string>): { caixa: Caixa; municipios: Malha["m"] } => {
  const soSul = !malha.m.some((m) => pintadas.has(m[0]) && !UFS_SUL.has(m[1]));
  return {
    caixa: caixaDoSul(malha, soSul),
    municipios: soSul ? malha.m.filter((m) => UFS_SUL.has(m[1])) : malha.m,
  };
};

/** Centroide do maior anel (o "corpo" do município, ignorando ilhas). */
const centroideDoMunicipio = (m: Malha["m"][number]): { lng: number; lat: number; area: number } | null => {
  let melhor: { lng: number; lat: number; area: number } | null = null;
  for (const poligono of m[6]) {
    const anel = poligono[0];
    if (!anel || anel.length < 6) continue;
    let a2 = 0, cx = 0, cy = 0;
    const n = anel.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const f = anel[2 * j] * anel[2 * i + 1] - anel[2 * i] * anel[2 * j + 1];
      a2 += f;
      cx += (anel[2 * j] + anel[2 * i]) * f;
      cy += (anel[2 * j + 1] + anel[2 * i + 1]) * f;
    }
    const area = Math.abs(a2 / 2);
    if (area === 0) continue;
    if (!melhor || area > melhor.area) melhor = { lng: cx / (3 * a2), lat: cy / (3 * a2), area };
  }
  return melhor;
};

type Retangulo = { x: number; y: number; w: number; h: number };
const colide = (a: Retangulo, b: Retangulo): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/**
 * Nomes das cidades no pôster aproximado, como no mapa do app: as rodadas em destaque e as
 * vizinhas apagadas. Maiores primeiro; nome que bateria em outro já escrito fica de fora.
 */
const rotularCidades = (
  ctx: CanvasRenderingContext2D,
  malha: Malha,
  pintadas: ReadonlySet<string>,
  projetar: (p: Coord) => [number, number],
  quadro: { x: number; y: number; w: number; h: number },
  caixa: Caixa,
) => {
  const itens = malha.m
    .filter((m) => m[7] && !(m[4] < caixa.minLng || m[2] > caixa.maxLng || m[5] < caixa.minLat || m[3] > caixa.maxLat))
    .map((m) => ({ m, c: centroideDoMunicipio(m), pintada: pintadas.has(m[0]) }))
    .filter((i): i is { m: Malha["m"][number]; c: NonNullable<ReturnType<typeof centroideDoMunicipio>>; pintada: boolean } => i.c !== null)
    .sort((a, b) => Number(b.pintada) - Number(a.pintada) || b.c.area - a.c.area);
  const ocupados: Retangulo[] = [];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const { m, c, pintada } of itens) {
    const [x, y] = projetar({ lng: c.lng, lat: c.lat });
    if (x < quadro.x + 20 || x > quadro.x + quadro.w - 20 || y < quadro.y + 20 || y > quadro.y + quadro.h - 20) continue;
    const tamanho = pintada ? 30 : 24;
    ctx.font = fonte(pintada ? 700 : 600, tamanho, "jakarta");
    const larg = ctx.measureText(m[7]).width;
    const caixaTexto = { x: x - larg / 2 - 6, y: y - tamanho / 2 - 4, w: larg + 12, h: tamanho + 8 };
    if (caixaTexto.x < quadro.x || caixaTexto.x + caixaTexto.w > quadro.x + quadro.w) continue;
    if (ocupados.some((o) => colide(o, caixaTexto))) continue;
    ocupados.push(caixaTexto);
    ctx.strokeStyle = "rgba(13, 14, 17, 0.9)";
    ctx.lineWidth = 7;
    ctx.strokeText(m[7], x, y);
    ctx.fillStyle = pintada ? "#ffffff" : "rgba(226, 191, 176, 0.62)";
    ctx.fillText(m[7], x, y);
  }
  ctx.textBaseline = "alphabetic";
};

/** Projeção equiretangular, com a correção do cosseno da latitude média. */
const criarProjecao = (caixa: Caixa, x: number, y: number, w: number, h: number) => {
  const fatorLng = Math.cos((((caixa.minLat + caixa.maxLat) / 2) * Math.PI) / 180);
  const larg = (caixa.maxLng - caixa.minLng) * fatorLng;
  const alt = caixa.maxLat - caixa.minLat;
  const escala = Math.min(w / larg, h / alt);
  const offX = x + (w - larg * escala) / 2;
  const offY = y + (h - alt * escala) / 2;
  return (p: Coord): [number, number] => [
    offX + (p.lng - caixa.minLng) * fatorLng * escala,
    offY + (caixa.maxLat - p.lat) * escala,
  ];
};

export const gerarImagemShareDesbravado = async ({
  dados,
  malha,
  link,
}: DadosImagemDesbravado): Promise<Blob> => {
  const canvas = document.createElement("canvas");
  canvas.width = LARGURA;
  canvas.height = ALTURA;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível");

  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, LARGURA, ALTURA);

  // Marca
  const logo = await carregarLogo();
  if (logo) {
    const h = 96;
    const w = (logo.width / logo.height) * h;
    ctx.drawImage(logo, (LARGURA - w) / 2, MARGEM, w, h);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = COR.laranja;
  ctx.font = fonte(700, 64, "barlow");
  ctx.fillText("ONDE JÁ RODEI", LARGURA / 2, 270);

  // Mapa
  const pintadas = new Set(dados.placar.municipios);
  const { caixa, aproximado } = caixaDoPoster(malha, pintadas);
  const quadro = { x: MARGEM, y: 330, w: LARGURA - MARGEM * 2, h: 1000 };
  const projetar = criarProjecao(caixa, quadro.x, quadro.y, quadro.w, quadro.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(quadro.x, quadro.y, quadro.w, quadro.h);
  ctx.clip();
  const [semLng, semLat] = [caixa.minLng - 0.05, caixa.minLat - 0.05];
  const [comLng, comLat] = [caixa.maxLng + 0.05, caixa.maxLat + 0.05];
  ctx.lineJoin = "round";
  const caminho = (anel: number[]) => {
    ctx.beginPath();
    for (let i = 0; i < anel.length; i += 2) {
      const [px, py] = projetar({ lng: anel[i], lat: anel[i + 1] });
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };
  for (const passo of [false, true]) {
    for (const m of malha.m) {
      const pintada = pintadas.has(m[0]);
      if (pintada !== passo) continue;
      if (aproximado && (m[4] < semLng || m[2] > comLng || m[5] < semLat || m[3] > comLat)) continue;
      for (const poligono of m[6]) {
        for (const anel of poligono) {
          caminho(anel);
          ctx.fillStyle = pintada ? COR.pintada : COR.cidade;
          ctx.fill("evenodd");
        }
        ctx.strokeStyle = pintada ? COR.contornoPintada : COR.contorno;
        ctx.lineWidth = aproximado ? (pintada ? 3 : 1.6) : pintada ? 1.6 : 1;
        for (const anel of poligono) {
          caminho(anel);
          ctx.stroke();
        }
      }
    }
  }

  // Traçados, sem os 500 m das pontas (a casa da pessoa não aparece).
  ctx.strokeStyle = COR.tracado;
  ctx.lineWidth = aproximado ? 7 : 3.5;
  ctx.lineCap = "round";
  for (const t of dados.tracados) {
    const pontos = cortarPontas(t);
    if (pontos.length < 2) continue;
    ctx.beginPath();
    pontos.forEach((p, i) => {
      const [px, py] = projetar(p);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  if (aproximado) rotularCidades(ctx, malha, pintadas, projetar, quadro, caixa);
  ctx.restore();

  // Mapa pequeno com a região em destaque (só quando o pôster está aproximado).
  if (aproximado) {
    const { caixa: caixaMini, municipios } = minimapa(malha, pintadas);
    const IW = 230;
    const IH = 270;
    const ix = quadro.x + 16;
    const iy = quadro.y + quadro.h - IH - 16;
    ctx.fillStyle = COR.fundo;
    ctx.fillRect(ix - 10, iy - 10, IW + 20, IH + 20);
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix - 10, iy - 10, IW + 20, IH + 20);
    ctx.clip();
    ctx.lineJoin = "round";
    const mini = criarProjecao(caixaMini, ix, iy, IW, IH);
    const caminhoMini = (anel: number[]) => {
      ctx.beginPath();
      for (let i = 0; i < anel.length; i += 2) {
        const [px, py] = mini({ lng: anel[i], lat: anel[i + 1] });
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    // Divisas: contorna os municípios do estado e preenche por cima; só a borda de fora sobra.
    for (const uf of new Set(municipios.map((m) => m[1]))) {
      const aneis = municipios.filter((m) => m[1] === uf).flatMap((m) => m[6].flatMap((p) => p.slice(0, 1)));
      ctx.strokeStyle = COR.texto;
      ctx.lineWidth = 4;
      for (const anel of aneis) {
        caminhoMini(anel);
        ctx.stroke();
      }
      ctx.fillStyle = ctx.strokeStyle = COR.estadoMini;
      ctx.lineWidth = 0.8; // fecha as frestas entre municípios vizinhos
      for (const anel of aneis) {
        caminhoMini(anel);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.fillStyle = COR.laranja;
    for (const m of municipios) {
      if (!pintadas.has(m[0])) continue;
      for (const poligono of m[6]) {
        if (!poligono[0]) continue;
        caminhoMini(poligono[0]);
        ctx.fill();
      }
    }
    const [x1, y1] = mini({ lng: caixa.minLng, lat: caixa.maxLat });
    const [x2, y2] = mini({ lng: caixa.maxLng, lat: caixa.minLat });
    ctx.strokeStyle = COR.texto;
    ctx.lineWidth = 3;
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    ctx.restore();
  }

  // Números
  ctx.fillStyle = COR.texto;
  ctx.font = fonte(700, 150, "barlow");
  ctx.fillText(`${dados.placar.municipios.length}`, LARGURA / 2, 1520);
  ctx.fillStyle = COR.muted;
  ctx.font = fonte(600, 44, "jakarta");
  ctx.fillText(textoPlacar(dados.placar).replace(/^\d+ /, ""), LARGURA / 2, 1585);

  const ufs = ufsDoPlacar(dados.placar.porEstado);
  const larguraUf = (LARGURA - MARGEM * 2) / ufs.length;
  ufs.forEach((uf, i) => {
    const cx = MARGEM + larguraUf * i + larguraUf / 2;
    ctx.fillStyle = COR.texto;
    ctx.font = fonte(700, 56, "barlow");
    ctx.fillText(textoPercentualEstado(dados.placar.porEstado, dados.placar.totaisEstado, uf), cx, 1690);
    ctx.fillStyle = COR.muted;
    ctx.font = fonte(600, 30, "jakarta");
    ctx.fillText(uf, cx, 1735);
  });

  // Rodapé
  ctx.fillStyle = COR.laranja;
  ctx.font = fonte(700, 40, "jakarta");
  ctx.fillText("Baixe o Rolê Moto", LARGURA / 2, 1820);
  ctx.fillStyle = COR.muted;
  ctx.font = fonte(600, 34, "jakarta");
  ctx.fillText(link, LARGURA / 2, 1868);

  return canvasParaPng(canvas);
};
