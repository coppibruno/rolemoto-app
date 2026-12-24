import type { RegiaoExterior } from "@/types/ranking-publico";
import { contornosDosEstados, type Malha, type MunicipioMalha } from "./desbravado";
import { visaoDaCaixa, type Visao } from "./visao-mapa";

export const LARGURA = 320;
export const ALTURA = 240;
export const PROPORCAO = ALTURA / LARGURA;
const MARGEM = 12;
export const TAMANHO_FONTE = 7;
/** Largura estimada de um caractere, para não sobrepor nomes. */
const LARGURA_CHAR = TAMANHO_FONTE * 0.55;

export type NomeNoMapa = { nome: string; x: number; y: number };
type Rotulo = { nome: string; x: number; y: number; area: number; exterior: boolean; folgaY: number };

type Area = { nome: string; caixa: RegiaoExterior["caixa"]; contornos: number[][]; exterior: boolean };

const areaDoMunicipio = (m: MunicipioMalha): Area => ({
  nome: m[7],
  caixa: [m[2], m[3], m[4], m[5]],
  contornos: m[6].map((poligono) => poligono[0]).filter(Boolean),
  exterior: false,
});

/** Centro e área do maior contorno (o "corpo", ignorando ilhas). */
const corpoDaArea = (a: Area) => {
  let melhor: { minX: number; maxX: number; minY: number; maxY: number; area: number } | null = null;
  for (const anel of a.contornos) {
    if (anel.length < 6) continue;
    let minX = 180, maxX = -180, minY = 90, maxY = -90;
    for (let i = 0; i < anel.length; i += 2) {
      minX = Math.min(minX, anel[i]);
      maxX = Math.max(maxX, anel[i]);
      minY = Math.min(minY, anel[i + 1]);
      maxY = Math.max(maxY, anel[i + 1]);
    }
    const area = (maxX - minX) * (maxY - minY);
    if (!melhor || area > melhor.area) melhor = { minX, maxX, minY, maxY, area };
  }
  return melhor;
};

/** Contornos (SVG) e nomes do mapa "onde já rodou". `null` sem nenhuma área. */
export const desenharAreasRodadas = (
  malha: Malha,
  municipios: readonly string[],
  exterior: readonly RegiaoExterior[] = [],
) => {
  const codigos = new Set(municipios);
  const alvo: Area[] = [
    ...exterior.map((r) => ({ ...r, exterior: true })),
    ...malha.m.filter((m) => codigos.has(m[0])).map(areaDoMunicipio),
  ];
  if (alvo.length === 0) return null;
  let minLng = 180, minLat = 90, maxLng = -180, maxLat = -90;
  for (const { caixa } of alvo) {
    minLng = Math.min(minLng, caixa[0]);
    minLat = Math.min(minLat, caixa[1]);
    maxLng = Math.max(maxLng, caixa[2]);
    maxLat = Math.max(maxLat, caixa[3]);
  }
  // Uma cidade sozinha ainda ganha uma moldura mínima (~1,2°).
  const MIN = 1.2;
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
  const fator = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const larguraGraus = (maxLng - minLng) * fator;
  const alturaGraus = maxLat - minLat;
  const escala = Math.min((LARGURA - 2 * MARGEM) / larguraGraus, (ALTURA - 2 * MARGEM) / alturaGraus);
  const dx = (LARGURA - larguraGraus * escala) / 2;
  const dy = (ALTURA - alturaGraus * escala) / 2;
  const x = (lng: number) => dx + (lng - minLng) * fator * escala;
  const y = (lat: number) => dy + (maxLat - lat) * escala;

  const limites = { minX: 0, minY: 0, maxX: LARGURA, maxY: ALTURA };
  const tracar = (anel: readonly number[]) => {
    const pts: string[] = [];
    for (let i = 0; i < anel.length; i += 2) {
      const px = x(anel[i]);
      const py = y(anel[i + 1]);
      limites.minX = Math.min(limites.minX, px);
      limites.maxX = Math.max(limites.maxX, px);
      limites.minY = Math.min(limites.minY, py);
      limites.maxY = Math.max(limites.maxY, py);
      pts.push(`${px.toFixed(2)},${py.toFixed(2)}`);
    }
    return `M${pts.join("L")}Z`;
  };

  let caminho = "";
  // Estados daqui entram inteiros no fundo; o enquadramento inicial segue as áreas rodadas.
  let caminhoFundo = contornosDosEstados(malha, codigos).map(tracar).join("");
  const candidatos: Rotulo[] = [];
  for (const a of alvo) {
    for (const anel of a.contornos) {
      if (a.exterior) caminhoFundo += tracar(anel);
      else caminho += tracar(anel);
    }
    const corpo = corpoDaArea(a);
    if (corpo && a.nome) {
      candidatos.push({
        nome: a.nome,
        x: x((corpo.minX + corpo.maxX) / 2),
        y: y((corpo.minY + corpo.maxY) / 2),
        area: corpo.area,
        exterior: a.exterior,
        folgaY: ((corpo.maxY - corpo.minY) * escala) / 4,
      });
    }
  }
  // Cidades antes das províncias, maiores primeiro: é a ordem de prioridade dos nomes.
  candidatos.sort((a, b) => Number(a.exterior) - Number(b.exterior) || b.area - a.area);
  const inicial: Visao = { x: 0, y: 0, w: LARGURA };
  const conteudo = visaoDaCaixa(limites, PROPORCAO, MARGEM);
  // "Ver tudo" nunca mostra menos que o enquadramento inicial.
  const total = visaoDaCaixa(
    {
      minX: Math.min(0, conteudo.x),
      minY: Math.min(0, conteudo.y),
      maxX: Math.max(LARGURA, conteudo.x + conteudo.w),
      maxY: Math.max(ALTURA, conteudo.y + conteudo.w * PROPORCAO),
    },
    PROPORCAO,
  );
  return { caminho, caminhoFundo, candidatos, inicial, total };
};

/**
 * Nomes que cabem na janela visível, sempre do mesmo tamanho na tela: ao aproximar abre
 * espaço e aparecem mais nomes. Um nome só entra se não bater em outro.
 */
export const posicionarNomes = (candidatos: readonly Rotulo[], visao: Visao): NomeNoMapa[] => {
  const k = visao.w / LARGURA;
  const altura = visao.w * PROPORCAO;
  const colocados: (NomeNoMapa & { w: number })[] = [];
  for (const c of candidatos) {
    if (c.x < visao.x || c.x > visao.x + visao.w || c.y < visao.y || c.y > visao.y + altura) continue;
    const w = c.nome.length * LARGURA_CHAR * k;
    // Perto da borda o nome entra para dentro em vez de sair cortado.
    const folga = w / 2 + 4 * k;
    const x = Math.min(Math.max(c.x, visao.x + folga), visao.x + visao.w - folga);
    const livre = (y: number) =>
      !colocados.some(
        (o) => Math.abs(o.x - x) < (o.w + w) / 2 + k && Math.abs(o.y - y) < (TAMANHO_FONTE + 1) * k,
      );
    // A província é grande: o nome dela desvia para cima ou para baixo, sem sair da área.
    const desvios = [0];
    if (c.exterior) for (let d = 3 * k; d <= c.folgaY; d += 3 * k) desvios.push(-d, d);
    const desvio = desvios.find((d) => livre(c.y + d));
    if (desvio !== undefined) colocados.push({ nome: c.nome, x, y: c.y + desvio, w });
  }
  return colocados;
};
