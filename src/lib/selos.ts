import type { CategoriaLocal } from "@/types/local";
import type { SeloPublico } from "@/types/selo";

export const MAX_SELOS_VISIVEIS = 4;

const ICONES: Record<CategoriaLocal, string> = {
  posto: "local_gas_station",
  bar_moto_point: "sports_bar",
  restaurante_estrada: "restaurant",
  mirante: "landscape",
  cafe: "local_cafe",
  padaria: "bakery_dining",
  pousada: "cottage",
};

export const ehCarimboRotaBiker = (selo: SeloPublico): boolean =>
  typeof selo.rotaBikerNumero === "number" && selo.rotaBikerNumero > 0;

export const iconeSelo = (selo: SeloPublico): string =>
  ehCarimboRotaBiker(selo) ? "flag" : ICONES[selo.categoria] ?? "where_to_vote";

/** "07" — o número no estilo do carimbo do passaporte. */
export const numeroCarimbo = (n: number): string => String(n).padStart(2, "0");

/** Carimbos do passaporte Rota Biker, do número menor para o maior. */
export const carimbosRotaBiker = (selos: readonly SeloPublico[]): SeloPublico[] =>
  selos.filter(ehCarimboRotaBiker).sort((a, b) => (a.rotaBikerNumero ?? 0) - (b.rotaBikerNumero ?? 0));

/** Paradas comuns (sem os carimbos Rota Biker). */
export const paradasComuns = (selos: readonly SeloPublico[]): SeloPublico[] =>
  selos.filter((s) => !ehCarimboRotaBiker(s));
