import type { RegiaoExterior } from "@/types/ranking-publico";
import { contornosDosEstados, type Malha, type MunicipioMalha } from "./desbravado";

export const LARGURA = 320;
export const ALTURA = 240;
const MARGEM = 12;
export const TAMANHO_FONTE = 7;
/** Largura estimada de um caractere, para não sobrepor nomes. */
const LARGURA_CHAR = TAMANHO_FONTE * 0.55;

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

  const tracar = (anel: readonly number[]) => {
    const pts: string[] = [];
    for (let i = 0; i < anel.length; i += 2) {
      pts.push(`${x(anel[i]).toFixed(1)},${y(anel[i + 1]).toFixed(1)}`);
    }
    return `M${pts.join("L")}Z`;
  };

  let caminho = "";
  // Estados daqui entram inteiros no fundo; o enquadramento segue as áreas rodadas e corta a sobra.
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
  // Cidades antes das províncias, maiores primeiro; um nome só entra se não bater em outro.
  candidatos.sort((a, b) => Number(a.exterior) - Number(b.exterior) || b.area - a.area);
  const colocados: (Rotulo & { w: number })[] = [];
  for (const c of candidatos) {
    const w = c.nome.length * LARGURA_CHAR;
    // Perto da borda o nome entra para dentro em vez de sair cortado.
    const cx = Math.min(Math.max(c.x, w / 2 + 4), LARGURA - w / 2 - 4);
    const livre = (cy: number) =>
      !colocados.some(
        (o) => Math.abs(o.x - cx) < (o.w + w) / 2 + 1 && Math.abs(o.y - cy) < TAMANHO_FONTE + 1,
      );
    // A província é grande: o nome dela desvia para cima ou para baixo, sem sair da área.
    const desvios = [0];
    if (c.exterior) for (let d = 3; d <= c.folgaY; d += 3) desvios.push(-d, d);
    const desvio = desvios.find((d) => livre(c.y + d));
    if (desvio !== undefined) colocados.push({ ...c, x: cx, y: c.y + desvio, w });
  }
  return { caminho, caminhoFundo, rotulos: colocados };
};
