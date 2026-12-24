import type { Coord } from "@/lib/mapa/tipos";
import type { RegiaoExterior } from "@/types/ranking-publico";

/** SPEC 082 (E2) — "Onde já rodei": dados, malha e privacidade (500 m das pontas). */

export type RespostaDesbravado = {
  municipios: string[];
  porEstado: Record<string, number>;
  kmTotal: number;
  totalTracados: number;
  totaisEstado: Record<string, number>;
  tracados: string[];
  /** Ausente enquanto a API antiga responder. */
  exterior?: RegiaoExterior[];
  pagina: number;
  temMais: boolean;
};

type Anel = number[];
export type MunicipioMalha = [
  codigo: string,
  uf: string,
  minLng: number,
  minLat: number,
  maxLng: number,
  maxLat: number,
  poligonos: Anel[][],
  nome: string,
];
export type Malha = { totais: Record<string, number>; m: MunicipioMalha[] };

export type DadosDesbravado = {
  placar: Pick<RespostaDesbravado, "municipios" | "porEstado" | "kmTotal" | "totalTracados" | "totaisEstado">;
  tracados: Coord[][];
  exterior?: RegiaoExterior[];
};

/** Q11: o começo e o fim de cada traçado ficam fora da imagem (a casa da pessoa). */
export const METROS_CORTE_PONTAS = 500;

const RAIO_TERRA_M = 6371000;
const rad = (g: number) => (g * Math.PI) / 180;

export const distanciaM = (a: Coord, b: Coord): number => {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * RAIO_TERRA_M * Math.asin(Math.sqrt(x));
};

/**
 * Tira os primeiros e os últimos `metros` do traçado. Traçado curto demais (≤ 2 × corte)
 * some por inteiro: não sobra nada que não seja a pontas.
 */
export const cortarPontas = (pontos: readonly Coord[], metros = METROS_CORTE_PONTAS): Coord[] => {
  if (pontos.length < 2) return [];
  const acumulado = [0];
  for (let i = 1; i < pontos.length; i++) {
    acumulado.push(acumulado[i - 1] + distanciaM(pontos[i - 1], pontos[i]));
  }
  const total = acumulado[acumulado.length - 1];
  if (total <= metros * 2) return [];
  return pontos.filter((_, i) => acumulado[i] >= metros && acumulado[i] <= total - metros);
};

/** Em graus² (~10 km²): abaixo disso é sobra da simplificação da malha, vira risco solto. */
const AREA_MINIMA_ANEL = 0.001;

const areaDoAnel = (anel: readonly number[]): number => {
  let soma = 0;
  for (let i = 0; i < anel.length; i += 2) {
    const j = (i + 2) % anel.length;
    soma += anel[i] * anel[j + 1] - anel[j] * anel[i + 1];
  }
  return Math.abs(soma) / 2;
};

/**
 * Contorno dos estados onde há alguma cidade desbravada, para o fundo clarinho. Junta os
 * municípios: a divisa entre dois deles aparece uma vez em cada sentido e se cancela,
 * sobrando só a borda do estado, que casa exata com a das cidades.
 */
export const contornosDosEstados = (malha: Malha, codigos: ReadonlySet<string>): number[][] => {
  const ufs = new Set(malha.m.filter((m) => codigos.has(m[0])).map((m) => m[1]));
  const saida: number[][] = [];
  for (const uf of ufs) {
    const arestas = new Map<string, [string, string]>();
    for (const m of malha.m) {
      if (m[1] !== uf) continue;
      for (const anel of m[6].flat()) {
        for (let i = 0; i < anel.length; i += 2) {
          const j = (i + 2) % anel.length;
          const a = `${anel[i]},${anel[i + 1]}`;
          const b = `${anel[j]},${anel[j + 1]}`;
          if (a === b) continue;
          if (!arestas.delete(`${b}|${a}`)) arestas.set(`${a}|${b}`, [a, b]);
        }
      }
    }
    const proximos = new Map<string, string[]>();
    for (const [a, b] of arestas.values()) proximos.set(a, [...(proximos.get(a) ?? []), b]);
    for (const inicio of proximos.keys()) {
      const anel: number[] = [];
      let ponto: string | undefined = inicio;
      while (ponto) {
        const seguinte: string | undefined = proximos.get(ponto)?.pop();
        if (!seguinte) break;
        anel.push(...ponto.split(",").map(Number));
        ponto = seguinte === inicio ? undefined : seguinte;
      }
      if (areaDoAnel(anel) >= AREA_MINIMA_ANEL) saida.push(anel);
    }
  }
  return saida;
};

/** [lng,lat,lng,lat,...] → pontos do mapa. */
export const anelParaCoords = (anel: readonly number[]): Coord[] => {
  const pontos: Coord[] = [];
  for (let i = 0; i < anel.length; i += 2) pontos.push({ lng: anel[i], lat: anel[i + 1] });
  return pontos;
};

/** Contornos externos (um por polígono) dos municípios desbravados, para pintar. */
export const contornosDosMunicipios = (malha: Malha, codigos: ReadonlySet<string>): Coord[][] => {
  const saida: Coord[][] = [];
  for (const m of malha.m) {
    if (!codigos.has(m[0])) continue;
    for (const poligono of m[6]) {
      const anel = poligono[0];
      if (!anel) continue;
      saida.push(anelParaCoords(anel));
    }
  }
  return saida;
};

export const percentualEstado = (
  porEstado: Record<string, number>,
  totais: Record<string, number>,
  uf: string,
): number => {
  const total = totais[uf] ?? 0;
  return total > 0 ? Math.round(((porEstado[uf] ?? 0) / total) * 100) : 0;
};

/** Para mostrar: quem já rodou no estado nunca vê "0%" (3 de 645 cidades vira "<1%"). */
export const textoPercentualEstado = (
  porEstado: Record<string, number>,
  totais: Record<string, number>,
  uf: string,
): string => {
  const valor = percentualEstado(porEstado, totais, uf);
  return valor === 0 && (porEstado[uf] ?? 0) > 0 ? "<1%" : `${valor}%`;
};

const UFS_PADRAO = ["SC", "PR", "RS"];

/** Até 3 estados para o placar: os mais rodados; sem nada rodado, o Sul. */
export const ufsDoPlacar = (porEstado: Record<string, number>): string[] => {
  const rodados = Object.entries(porEstado)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([uf]) => uf);
  const todos = [...rodados, ...UFS_PADRAO.filter((u) => !rodados.includes(u))];
  return todos.slice(0, 3);
};

const pluralizar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export const textoPlacar = (p: DadosDesbravado["placar"]): string => {
  const km = Math.round(p.kmTotal).toLocaleString("pt-BR");
  const estados = Object.keys(p.porEstado).length;
  return `${pluralizar(p.municipios.length, "cidade", "cidades")} · ${km} km · ${pluralizar(estados, "estado", "estados")}`;
};
