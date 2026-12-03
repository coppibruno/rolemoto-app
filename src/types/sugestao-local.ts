import type { CategoriaCatalogo, HorarioDiaLocal, TipoLocal } from "./local";

export const FACETAS_BUSCA = [
  "turismo",
  "restaurante",
  "padaria",
  "cafe",
  "mirante",
  "natureza",
] as const;

export type FacetaBusca = (typeof FACETAS_BUSCA)[number];

/** Ponto turístico (serra) ligado. Mirante começa desligado. */
export const FACETAS_PADRAO: FacetaBusca[] = FACETAS_BUSCA.filter(
  (faceta) => faceta !== "mirante",
);

export const ROTULO_FACETA: Record<FacetaBusca, string> = {
  turismo: "Ponto turístico",
  restaurante: "Restaurante",
  padaria: "Padaria",
  cafe: "Café",
  mirante: "Mirante",
  natureza: "Natureza",
};

export type StatusSugestaoLocal = "pendente" | "aprovada" | "recusada";

export type SugestaoLocal = {
  id: string;
  placeId: string;
  nome: string;
  endereco: string;
  lat: number;
  lng: number;
  /** SPEC 075. Ausente em resposta antiga = `local`. */
  tipo?: TipoLocal;
  categoriaSugerida: CategoriaCatalogo;
  nota: number;
  motivos: string[];
  sementeId: string;
  sementeNome: string;
  distanciaSementeKm: number;
  linkMaps: string;
  fotoFachadaUrl: string;
  fotoAtribuicao: string;
  aberto24h: boolean;
  horarios: HorarioDiaLocal[];
  horarioCompleto: boolean;
  status: StatusSugestaoLocal;
  localId: string | null;
  /** Uid do piloto que sugeriu pelo app; `null` na busca do Places. */
  sugeridoPor?: string | null;
  observacao?: string;
  createdAt: string;
  updatedAt: string;
};

export type AprovarSugestaoLocal = {
  nome?: string;
  endereco?: string;
  categoria: CategoriaCatalogo;
  facilidades?: string[];
  aberto24h: boolean;
  horarios?: HorarioDiaLocal[];
};

export type ResultadoBuscaSugestoes = {
  sementes: string[];
  lidas: number;
  gravadas: number;
  ignoradas: number;
};
