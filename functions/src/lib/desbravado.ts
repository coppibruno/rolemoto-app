import {existsSync, readFileSync} from "node:fs";
import {join} from "node:path";
import {haversineKm} from "./geo";
import {decodificarPolyline, type PontoLatLng} from "./tracado";

/**
 * SPEC 082 (E2) — "Onde já rodei". Lib pura (a leitura da malha é a única E/S).
 * Uma cidade é desbravada quando algum traçado gravado passa dentro do polígono dela.
 * O resultado é recalculado do zero a partir dos traçados: rodar duas vezes dá o mesmo número.
 */

type Anel = number[]; // [lng,lat,lng,lat,...]
export type Poligono = Anel[];
export type MunicipioMalha = [
  codigo: string,
  uf: string,
  minLng: number,
  minLat: number,
  maxLng: number,
  maxLat: number,
  poligonos: Poligono[],
  nome?: string,
];
export type Malha = {totais: Record<string, number>; m: MunicipioMalha[]};

export type Desbravado = {
  municipios: string[];
  porEstado: Record<string, number>;
  kmTotal: number;
  totalTracados: number;
};

/** Passo máximo entre vértices testados: traçado esparso não pode "pular" uma cidade. */
const PASSO_MAX_KM = 1;

let malhaEmMemoria: Malha | null = null;

export const carregarMalha = (): Malha => {
  if (malhaEmMemoria) return malhaEmMemoria;
  // Compilado (functions/lib/lib) e em teste (functions/src/lib): a pasta é functions/data.
  const candidatos = [
    join(__dirname, "..", "..", "data", "municipios-brasil.json"),
    join(__dirname, "..", "..", "..", "data", "municipios-brasil.json"),
  ];
  const arquivo = candidatos.find((c) => existsSync(c));
  if (!arquivo) throw new Error("malha de municípios não encontrada");
  malhaEmMemoria = JSON.parse(readFileSync(arquivo, "utf8")) as Malha;
  return malhaEmMemoria;
};

/** Regra par-ímpar sobre todos os anéis (buracos entram sozinhos). */
export const dentroDoPoligono = (lng: number, lat: number, poligono: Poligono): boolean => {
  let dentro = false;
  for (const anel of poligono) {
    const n = anel.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = anel[2 * i];
      const yi = anel[2 * i + 1];
      const xj = anel[2 * j];
      const yj = anel[2 * j + 1];
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
        dentro = !dentro;
      }
    }
  }
  return dentro;
};

const dentroDoMunicipio = (m: MunicipioMalha, lng: number, lat: number): boolean => {
  if (lng < m[2] || lng > m[4] || lat < m[3] || lat > m[5]) return false;
  return m[6].some((p) => dentroDoPoligono(lng, lat, p));
};

/** Vértices + pontos intermediários, para segmentos longos não pularem cidades. */
export const adensar = (pontos: readonly PontoLatLng[]): PontoLatLng[] => {
  const saida: PontoLatLng[] = [];
  for (let i = 0; i < pontos.length; i++) {
    saida.push(pontos[i]);
    const prox = pontos[i + 1];
    if (!prox) continue;
    const d = haversineKm(pontos[i].lat, pontos[i].lng, prox.lat, prox.lng);
    const passos = Math.floor(d / PASSO_MAX_KM);
    for (let k = 1; k <= passos; k++) {
      const t = k / (passos + 1);
      saida.push({
        lat: pontos[i].lat + (prox.lat - pontos[i].lat) * t,
        lng: pontos[i].lng + (prox.lng - pontos[i].lng) * t,
      });
    }
  }
  return saida;
};

export const municipiosDoTracado = (
  pontos: readonly PontoLatLng[],
  malha: Malha = carregarMalha(),
): Set<string> => {
  const achados = new Set<string>();
  let ultimo: MunicipioMalha | null = null;
  for (const p of adensar(pontos)) {
    if (ultimo && dentroDoMunicipio(ultimo, p.lng, p.lat)) continue;
    ultimo = null;
    for (const m of malha.m) {
      if (dentroDoMunicipio(m, p.lng, p.lat)) {
        ultimo = m;
        achados.add(m[0]);
        break;
      }
    }
  }
  return achados;
};

export const kmDoTracado = (pontos: readonly PontoLatLng[]): number => {
  let total = 0;
  for (let i = 1; i < pontos.length; i++) {
    total += haversineKm(pontos[i - 1].lat, pontos[i - 1].lng, pontos[i].lat, pontos[i].lng);
  }
  return total;
};

export type TracadoGravado = {tracado?: string; distanciaKm?: number};

/** Soma de todos os traçados da pessoa, inclusive os privados (Q23). */
export const calcularDesbravado = (
  tracados: readonly TracadoGravado[],
  malha: Malha = carregarMalha(),
): Desbravado => {
  const codigos = new Set<string>();
  let km = 0;
  let total = 0;
  for (const t of tracados) {
    const pontos = t.tracado ? decodificarPolyline(t.tracado) : [];
    if (pontos.length === 0) continue;
    total += 1;
    km += Number.isFinite(t.distanciaKm) && (t.distanciaKm as number) > 0 ?
      (t.distanciaKm as number) :
      kmDoTracado(pontos);
    for (const c of municipiosDoTracado(pontos, malha)) codigos.add(c);
  }
  const ufDe = new Map(malha.m.map((m) => [m[0], m[1]]));
  const porEstado: Record<string, number> = {};
  for (const c of codigos) {
    const uf = ufDe.get(c);
    if (uf) porEstado[uf] = (porEstado[uf] ?? 0) + 1;
  }
  return {
    municipios: [...codigos].sort(),
    porEstado,
    kmTotal: Math.round(km * 10) / 10,
    totalTracados: total,
  };
};

/** Para o desenho: no máximo `max` vértices, mantendo o primeiro e o último. */
export const simplificarTracado = (
  pontos: readonly PontoLatLng[],
  max = 300,
): PontoLatLng[] => {
  if (pontos.length <= max) return [...pontos];
  const saida: PontoLatLng[] = [];
  const passo = (pontos.length - 1) / (max - 1);
  for (let i = 0; i < max; i++) saida.push(pontos[Math.round(i * passo)]);
  return saida;
};
