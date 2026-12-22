import type {OfertaVigenteResumo} from "./oferta-local";

export type CategoriaLocal =
  | "posto"
  | "bar_moto_point"
  | "restaurante_estrada"
  | "mirante"
  | "cafe"
  | "padaria"
  | "pousada";

/** SPEC 075. Serviços ficam na mesma coleção `locais`, com `tipo = servico`. */
export type CategoriaServico =
  | "oficina_mecanica"
  | "loja_pecas"
  | "pneus"
  | "lava_rapido"
  | "guincho_socorro"
  | "vestuario_capacete"
  | "eletrica_injecao"
  | "estetica"
  | "hotel"
  | "concessionaria";

/** Documento sem o campo é lido como `local`. */
export type TipoLocal = "local" | "servico";

export type CategoriaCatalogo = CategoriaLocal | CategoriaServico;

export type FacilidadeLocal =
  | "patio_amplo_50"
  | "calibrador_alta_pressao"
  | "banheiros_limpos"
  | "conveniencia_cafe"
  | "wifi_aberto"
  | "cameras_24h";

/** 0 = domingo … 6 = sábado (mesmo índice do `Date.getDay()`). */
export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type HorarioDiaLocal = {
  dia: DiaSemana;
  fechado: boolean;
  abertura: string | null;
  fechamento: string | null;
};

export interface Local {
  id: string;
  nome: string;
  endereco: string;
  lat: number;
  lng: number;
  tipo: TipoLocal;
  categoria: CategoriaCatalogo;
  facilidades: FacilidadeLocal[];
  aberto24h: boolean;
  horarios: HorarioDiaLocal[];
  linkMaps: string;
  /** Capa. É a primeira de `fotosUrls` (vazia quando não há foto). */
  fotoFachadaUrl: string;
  /** Até 5 fotos. Documentos antigos sem o campo são lidos como `[fotoFachadaUrl]`. */
  fotosUrls: string[];
  /** Crédito da foto quando ela veio da Places. Vazio no cadastro manual. */
  fotoAtribuicao: string;
  /** `null` no cadastro manual e em documentos antigos. */
  googlePlaceId: string | null;
  criadorId: string;
  notaMedia: number;
  totalAvaliacoes: number;
  recomendacoesComboio: number;
  /** SPEC 082 — monumento/parada da Rota Biker (continua sendo um local comum). */
  rotaBiker?: boolean;
  /** Número oficial do monumento (1–47). */
  rotaBikerNumero?: number | null;
  /** SPEC 091 AP7: última vez que o dono mudou o nome (limite de 1 por mês). */
  nomeAlteradoEm?: string | null;
  nomeAlteradoPor?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type LocalPublicacao = Omit<
  Local,
  | "id"
  | "tipo"
  | "criadorId"
  | "createdAt"
  | "updatedAt"
  | "notaMedia"
  | "totalAvaliacoes"
  | "recomendacoesComboio"
  | "googlePlaceId"
  | "fotoAtribuicao"
  | "nomeAlteradoEm"
  | "nomeAlteradoPor"
>;

export type LocalCreate = LocalPublicacao & {
  /** Ausente grava `local`. */
  tipo?: TipoLocal;
  criadorId: string;
  googlePlaceId?: string | null;
  fotoAtribuicao?: string;
};

export type LocalFeedItem = Local & {
  distanciaKm: number;
  avaliado: boolean;
  favorito: boolean;
  ofertaVigente: OfertaVigenteResumo | null;
};

export type LocalDetalhe = Local & {
  avaliado: boolean;
  favorito: boolean;
  checkinProprio: boolean;
  ofertaVigente: OfertaVigenteResumo | null;
  souDono: boolean;
  /** Sem `donoId`: o botão "É o meu negócio" pode aparecer (SPEC 091 AP6). */
  semDono: boolean;
  pedidoDonoPendente: boolean;
  pedidoEnderecoPendente: boolean;
  /** Só para admin; a chave não vai no JSON de quem não é. */
  dono?: {uid: string; nome: string} | null;
};

export const CATEGORIAS_LOCAL: CategoriaLocal[] = [
  "posto",
  "bar_moto_point",
  "restaurante_estrada",
  "mirante",
  "cafe",
  "padaria",
  "pousada",
];

export const CATEGORIAS_SERVICO: CategoriaServico[] = [
  "oficina_mecanica",
  "loja_pecas",
  "pneus",
  "lava_rapido",
  "guincho_socorro",
  "vestuario_capacete",
  "eletrica_injecao",
  "estetica",
  "hotel",
  "concessionaria",
];

/** Categoria antiga de `locais`, migrada para serviço (`oficina_mecanica`). */
export const CATEGORIA_LEGADA_OFICINA = "oficina";

export const FACILIDADES_LOCAL: FacilidadeLocal[] = [
  "patio_amplo_50",
  "calibrador_alta_pressao",
  "banheiros_limpos",
  "conveniencia_cafe",
  "wifi_aberto",
  "cameras_24h",
];

export const DIAS_SEMANA: DiaSemana[] = [0, 1, 2, 3, 4, 5, 6];
