import {existsSync, readFileSync} from "node:fs";
import {join} from "node:path";
import {dentroDoPoligono, type Desbravado, type Poligono} from "./desbravado";
import {haversineKm} from "./geo";
import type {PontoLatLng} from "./tracado";

/**
 * SPEC 090 — bandeiras de estados e países. Lib pura (a leitura da malha é a única E/S).
 * Os km de cada estado vêm do traçado inteiro; o país é a soma dos seus estados.
 * Recalculado do zero a cada vez: rodar duas vezes dá o mesmo resultado.
 */

export type EstadoMalha = [
  codigo: string,
  pais: string,
  minLng: number,
  minLat: number,
  maxLng: number,
  maxLat: number,
  poligonos: Poligono[],
];
export type MalhaMundo = {
  estados: EstadoMalha[];
  /** código (estado ou país) → nome pt-BR. */
  nomes: Record<string, string>;
  /** Grade 1°×1°: "lng,lat" da célula → índices dos estados que a tocam. */
  grade: Record<string, number[]>;
};

export type Bandeira = {
  /** "BR-SC" (estado) ou "BR" (país). */
  codigo: string;
  /** Km somados ali, 1 casa decimal. */
  km: number;
  /** `iniciadoEm` do rolê mais antigo que passou ali. */
  primeiraVezEm: string;
};

export type BandeiraNova = {
  tipo: "estado" | "pais";
  codigo: string;
  nome: string;
  pais: string;
};

export type DesbravadoCompleto = Desbravado & {estados: Bandeira[]; paises: Bandeira[]};

export type RoleParaBandeiras = {segmentos: PontoLatLng[][]; iniciadoEm: string};

/** Mínimo de traçado dentro do estado/país para ganhar a bandeira (Q4). */
export const KM_MINIMO_BANDEIRA = 1;
/** Passo máximo entre pontos testados. */
const PASSO_KM = 1;
/** Um salto absurdo de GPS não pode travar o cálculo. */
const PASSOS_MAX = 5000;

let malhaEmMemoria: MalhaMundo | null = null;

export const carregarMalhaMundo = (): MalhaMundo => {
  if (malhaEmMemoria) return malhaEmMemoria;
  // Compilado (functions/lib/lib) e em teste (functions/src/lib): a pasta é functions/data.
  const candidatos = [
    join(__dirname, "..", "..", "data", "regioes-mundo.json"),
    join(__dirname, "..", "..", "..", "data", "regioes-mundo.json"),
  ];
  const arquivo = candidatos.find((c) => existsSync(c));
  if (!arquivo) throw new Error("malha mundial não encontrada");
  malhaEmMemoria = JSON.parse(readFileSync(arquivo, "utf8")) as MalhaMundo;
  return malhaEmMemoria;
};

const dentroDoEstado = (e: EstadoMalha, lng: number, lat: number): boolean => {
  if (lng < e[2] || lng > e[4] || lat < e[3] || lat > e[5]) return false;
  return e[6].some((p) => dentroDoPoligono(lng, lat, p));
};

/** Índice do estado que contém o ponto, ou -1 (mar, balsa). `ultimo` é o cache do anterior. */
const localizar = (
  malha: MalhaMundo,
  lng: number,
  lat: number,
  ultimo: number,
): number => {
  if (ultimo >= 0 && dentroDoEstado(malha.estados[ultimo], lng, lat)) return ultimo;
  const candidatos = malha.grade[`${Math.floor(lng)},${Math.floor(lat)}`];
  if (!candidatos) return -1;
  for (const i of candidatos) {
    if (i !== ultimo && dentroDoEstado(malha.estados[i], lng, lat)) return i;
  }
  return -1;
};

/**
 * Km do traçado em cada estado. Cada aresta é adensada (passo ≤ 1 km) e o comprimento de cada
 * pedaço vai para o estado do seu ponto médio. Segmentos (pausa, SPEC 088) nunca são ligados.
 */
export const kmPorEstadoDoTracado = (
  segmentos: readonly (readonly PontoLatLng[])[],
  malha: MalhaMundo = carregarMalhaMundo(),
): Map<string, number> => {
  const km = new Map<string, number>();
  let ultimo = -1;
  for (const seg of segmentos) {
    for (let i = 1; i < seg.length; i++) {
      const a = seg[i - 1];
      const b = seg[i];
      const d = haversineKm(a.lat, a.lng, b.lat, b.lng);
      if (!(d > 0)) continue;
      const passos = Math.min(PASSOS_MAX, Math.max(1, Math.ceil(d / PASSO_KM)));
      const parte = d / passos;
      for (let k = 0; k < passos; k++) {
        const t = (k + 0.5) / passos;
        const lat = a.lat + (b.lat - a.lat) * t;
        const lng = a.lng + (b.lng - a.lng) * t;
        const idx = localizar(malha, lng, lat, ultimo);
        if (idx < 0) continue;
        ultimo = idx;
        const codigo = malha.estados[idx][0];
        km.set(codigo, (km.get(codigo) ?? 0) + parte);
      }
    }
  }
  return km;
};

type Acumulado = {km: number; primeira: string};

const somar = (mapa: Map<string, Acumulado>, codigo: string, km: number, quando: string) => {
  const atual = mapa.get(codigo);
  if (!atual) {
    mapa.set(codigo, {km, primeira: quando});
    return;
  }
  atual.km += km;
  if (quando < atual.primeira) atual.primeira = quando;
};

const paraLista = (mapa: Map<string, Acumulado>): Bandeira[] =>
  [...mapa.entries()]
    .filter(([, v]) => v.km >= KM_MINIMO_BANDEIRA)
    .map(([codigo, v]) => ({
      codigo,
      km: Math.round(v.km * 10) / 10,
      primeiraVezEm: v.primeira,
    }))
    .sort((a, b) =>
      a.primeiraVezEm < b.primeiraVezEm ? -1 :
        a.primeiraVezEm > b.primeiraVezEm ? 1 :
          a.codigo.localeCompare(b.codigo));

export const calcularBandeiras = (
  roles: readonly RoleParaBandeiras[],
  malha: MalhaMundo = carregarMalhaMundo(),
): {estados: Bandeira[]; paises: Bandeira[]} => {
  const paisDe = new Map(malha.estados.map((e) => [e[0], e[1]]));
  const estados = new Map<string, Acumulado>();
  const paises = new Map<string, Acumulado>();
  for (const role of roles) {
    for (const [codigo, km] of kmPorEstadoDoTracado(role.segmentos, malha)) {
      somar(estados, codigo, km, role.iniciadoEm);
      somar(paises, paisDe.get(codigo) ?? codigo.slice(0, 2), km, role.iniciadoEm);
    }
  }
  // Microestado sem admin-1 entra com codigo === pais: só vale como país.
  for (const codigo of [...estados.keys()]) {
    if (paisDe.get(codigo) === codigo) estados.delete(codigo);
  }
  return {estados: paraLista(estados), paises: paraLista(paises)};
};

export type RegiaoExterior = {
  codigo: string;
  nome: string;
  /** Nome do país em pt-BR. */
  pais: string;
  /** [minLng, minLat, maxLng, maxLat] */
  caixa: [number, number, number, number];
  /** Só o contorno externo de cada polígono: [lng,lat,lng,lat,...]. */
  contornos: number[][];
};

/**
 * Contornos das províncias/estados fora do Brasil, para o mapa "onde já rodou" (dentro do
 * Brasil ele pinta cidades). Microestado, que não tem província, entra com o país inteiro.
 */
export const regioesNoExterior = (
  d: {estados: readonly Pick<Bandeira, "codigo">[]; paises: readonly Pick<Bandeira, "codigo">[]},
  malha: MalhaMundo = carregarMalhaMundo(),
): RegiaoExterior[] => {
  const codigos = new Set([...d.estados, ...d.paises].map((b) => b.codigo));
  return malha.estados
    .filter((e) => e[1] !== "BR" && codigos.has(e[0]))
    .map((e) => ({
      codigo: e[0],
      nome: malha.nomes[e[0]] ?? e[0],
      pais: malha.nomes[e[1]] ?? e[1],
      caixa: [e[2], e[3], e[4], e[5]],
      contornos: e[6].map((p) => p[0]).filter((anel) => anel?.length >= 6),
    }));
};

type ComBandeiras = {estados?: Bandeira[]; paises?: Bandeira[]};

/** O que apareceu em `depois` e não existia em `antes`: estados primeiro, países por último. */
export const diferencaBandeiras = (
  antes: ComBandeiras | null | undefined,
  depois: ComBandeiras,
  malha: MalhaMundo = carregarMalhaMundo(),
): BandeiraNova[] => {
  const tinhaEstado = new Set((antes?.estados ?? []).map((b) => b.codigo));
  const tinhaPais = new Set((antes?.paises ?? []).map((b) => b.codigo));
  const nome = (c: string) => malha.nomes[c] ?? c;
  const novos: BandeiraNova[] = [];
  for (const b of depois.estados ?? []) {
    if (tinhaEstado.has(b.codigo)) continue;
    const pais = b.codigo.split("-")[0];
    novos.push({tipo: "estado", codigo: b.codigo, nome: nome(b.codigo), pais});
  }
  for (const b of depois.paises ?? []) {
    if (tinhaPais.has(b.codigo)) continue;
    novos.push({tipo: "pais", codigo: b.codigo, nome: nome(b.codigo), pais: b.codigo});
  }
  return novos;
};
