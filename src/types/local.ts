import type { DonoLocal, OfertaVigenteResumo } from "./oferta-local";
import type { EventoAoVivoResumo } from "./story-local";

export type CategoriaLocal =
  | "posto"
  | "bar_moto_point"
  | "restaurante_estrada"
  | "mirante"
  | "cafe"
  | "padaria"
  | "pousada";

/** SPEC 075. Serviços moram em `locais` com `tipo = servico`. */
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

/** Ausente em resposta antiga = `local`. */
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
  tipo?: TipoLocal;
  categoria: CategoriaCatalogo;
  facilidades: FacilidadeLocal[];
  aberto24h: boolean;
  horarios: HorarioDiaLocal[];
  linkMaps: string;
  /** Capa dos cards. Primeira entrada de `fotosUrls`. */
  fotoFachadaUrl: string;
  /** Galeria do detalhe, até 5. A primeira é a capa. */
  fotosUrls: string[];
  fotoAtribuicao?: string;
  googlePlaceId?: string | null;
  criadorId: string;
  notaMedia: number;
  totalAvaliacoes: number;
  recomendacoesComboio: number;
  /** SPEC 082 — monumento da Rota Biker (local comum com carimbo no check-in). */
  rotaBiker?: boolean;
  rotaBikerNumero?: number | null;
  createdAt: string;
  updatedAt: string;
  /** `GET /locais` e `GET /locais/:id`. `null` sem oferta no ar. */
  ofertaVigente?: OfertaVigenteResumo | null;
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
>;

export type LocalFeedItem = Local & {
  distanciaKm: number;
  avaliado: boolean;
  favorito: boolean;
};

export type LocalDetalhe = Local & {
  avaliado: boolean;
  favorito: boolean;
  checkinProprio: boolean;
  storiesAtivas: number;
  eventoAoVivo: EventoAoVivoResumo | null;
  souDono: boolean;
  /** SPEC 091 AP6: sem dono, qualquer organizador pode pedir "É o meu negócio". */
  semDono?: boolean;
  /** O usuário já pediu e a equipe ainda não respondeu. */
  pedidoDonoPendente?: boolean;
  /** SPEC 091 AP7: pedido de mudança de endereço do dono, em análise. */
  pedidoEnderecoPendente?: boolean;
  /** Só vem para admin. */
  dono?: DonoLocal | null;
};

export type HorarioDiaForm = {
  dia: DiaSemana;
  fechado: boolean;
  abertura: string;
  fechamento: string;
};

export type CriarLocalForm = {
  nome: string;
  endereco: string;
  lat: number | null;
  lng: number | null;
  categoria: CategoriaLocal | null;
  facilidades: FacilidadeLocal[];
  aberto24h: boolean;
  horarios: HorarioDiaForm[];
  fotos: File[];
};

export type ErrosCriarLocal = {
  nome?: string;
  endereco?: string;
  categoria?: string;
  horario?: string;
  foto?: string;
};

/** `GET /servicos`. `distanciaKm` é `null` sem lat/lng. */
export type ServicoItem = Local & {
  tipo: "servico";
  categoria: CategoriaServico;
  distanciaKm: number | null;
  avaliado: boolean;
  favorito: boolean;
};
