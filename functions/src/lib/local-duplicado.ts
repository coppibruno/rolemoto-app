import {haversineKm} from "./geo";
import type {Local, TipoLocal} from "../types/local";

/** SPEC 091 AP6 item 8 — "Já existe Café Mirante a 300 m. É o seu?". */
export const RAIO_DUPLICADO_KM = 0.3;
const MAX_ITENS = 3;

export type LocalParecido = {
  id: string;
  nome: string;
  endereco: string;
  tipo: TipoLocal;
  distanciaM: number;
};

/** Mesmo tipo (local ou serviço) dentro do raio, do mais perto para o mais longe. */
export const locaisParecidos = (
  locais: Pick<Local, "id" | "nome" | "endereco" | "lat" | "lng" | "tipo">[],
  ponto: {lat: number; lng: number; tipo: TipoLocal},
  raioKm: number = RAIO_DUPLICADO_KM,
): LocalParecido[] =>
  locais
    .filter((l) => (l.tipo === "servico" ? "servico" : "local") === ponto.tipo)
    .map((l) => ({l, km: haversineKm(ponto.lat, ponto.lng, l.lat, l.lng)}))
    .filter(({km}) => km <= raioKm)
    .sort((a, b) => a.km - b.km)
    .slice(0, MAX_ITENS)
    .map(({l, km}) => ({
      id: l.id,
      nome: l.nome,
      endereco: l.endereco,
      tipo: l.tipo === "servico" ? "servico" : "local",
      distanciaM: Math.round(km * 1000),
    }));
