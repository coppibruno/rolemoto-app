import type {ParticipantesBloco} from "./participante";
import type {Localizacao} from "./role";

export type TipoEvento =
  | "moto_point"
  | "moto_point_semanal"
  | "track_day"
  | "cafe_pilotos"
  | "exposicao_custom"
  | "festival"
  | "beneficente"
  | "festa_clube";

export type AcessoEvento = "gratis" | "ingresso";

/**
 * Quem pode participar:
 * - aberto: todos (padrão; docs antigos);
 * - fechado: todos pedem e quem criou aprova (evento sem clube);
 * - so_membros: só membros do clube organizador;
 * - membros_e_pedidos: membros entram direto, quem é de fora pede ao líder.
 * Os três últimos não têm ingresso.
 */
export type ParticipacaoEvento = "aberto" | "fechado" | "so_membros" | "membros_e_pedidos";

export const PARTICIPACOES_EVENTO: ParticipacaoEvento[] = [
  "aberto",
  "fechado",
  "so_membros",
  "membros_e_pedidos",
];

export type AtracaoEvento =
  | "estacionamento_monitorado"
  | "musica_ao_vivo"
  | "chopp_hamburguer"
  | "bancada_ferramentas"
  | "area_coberta";

/** Link externo do álbum (SPEC 065). Até 10 por ocorrência (SPEC 087). */
export interface AlbumEvento {
  id: string;
  url: string;
  createdAt: string;
  criadoPor: string;
}

export type AutorAlbumPublico = {
  uid: string;
  apelido: string;
  fotoUrl: string;
};

export type AlbumEventoPublico = {
  id: string;
  url: string;
  createdAt: string;
  autor: AutorAlbumPublico | null;
  possoRemover: boolean;
};

export type OrigemSugestaoEvento = {
  fonte: "motoclub" | "instagram";
  /** Link do post do Instagram (ou site) que anunciou o evento. */
  urlOrigem: string;
};

/** Destaque manual do admin (SPEC 089). Datas em ISO. */
export interface ImpulsionamentoEvento {
  inicio: string;
  fim: string;
  porUid: string;
  atualizadoEm: string;
}

/**
 * Cupom do evento: aponta para uma oferta do local (SPEC 089). O app só
 * informa; quem retira e controla a quantidade é o estabelecimento.
 */
export interface CupomEventoDoc {
  ofertaId: string;
}

export interface Evento {
  id: string;
  titulo: string;
  tipo: TipoEvento;
  local: Localizacao;
  /** Ponto do catálogo. Docs antigos sem o campo são `null`. */
  localId: string | null;
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
  acesso: AcessoEvento;
  linkIngresso: string | null;
  atracoes: AtracaoEvento[];
  fotoCapaUrl: string;
  informacoes: string;
  criadorId: string;
  /** Motoclube organizador. Docs antigos sem o campo são `null`. */
  motoclubeId: string | null;
  /** Docs antigos sem o campo são `aberto`. */
  participacao: ParticipacaoEvento;
  /** Série semanal. Docs antigos sem o campo são `null`. */
  serieId: string | null;
  /** `yyyy-mm-dd` da abertura em São Paulo. `null` no avulso. */
  ocorrenciaYmd: string | null;
  /** A regra da série não pisa numa data ajustada à mão. */
  ocorrenciaAjustada: boolean;
  /** Data pulada com inscrição ou avaliação. Docs antigos são `false`. */
  cancelada: boolean;
  /**
   * Dono do evento vindo da fila de sugestões (SPEC 091 AP6, Q19). Separado de
   * `criadorId` (o admin que homologou). Docs antigos = `null`.
   */
  organizadorId: string | null;
  /** Evento nascido da fila de sugestões: guarda a prova do cartaz. Docs antigos = `null`. */
  origemSugestao: OrigemSugestaoEvento | null;
  /** Links de álbum externo. Docs antigos = `[]`. */
  albuns: AlbumEvento[];
  /** Já disparou o push da 1ª publicação. Docs antigos = `false`. */
  albumNotificado: boolean;
  /** ISO do álbum mais recente (SPEC 087). Docs antigos = `null`. */
  ultimoAlbumEm: string | null;
  notaMedia: number;
  totalAvaliacoes: number;
  recomendacoesComboio: number;
  /** SPEC 089. Ausente = `null`. Nunca sai para o cliente comum. */
  impulsionamento?: ImpulsionamentoEvento | null;
  /** SPEC 089. Ausente = `null`. O cliente recebe `cupom`. */
  cupomEvento?: CupomEventoDoc | null;
  createdAt: string;
  updatedAt: string;
}

export type RecorrenciaEvento = {
  serieId: string;
  diaSemana: number;
  rotulo: string;
};

export type EventoPublicacao = Omit<
  Evento,
  | "id"
  | "criadorId"
  | "createdAt"
  | "updatedAt"
  | "notaMedia"
  | "totalAvaliacoes"
  | "recomendacoesComboio"
  | "organizadorId"
  | "origemSugestao"
  | "albuns"
  | "albumNotificado"
  | "ultimoAlbumEm"
  | "impulsionamento"
  | "cupomEvento"
>;

export type EventoCreate = EventoPublicacao & {
  criadorId: string;
  cupomEvento?: {ofertaId: string} | null;
};

export type EventoFeedItem = Evento & {
  distanciaKm: number;
  inscrito: boolean;
  avaliado: boolean;
  participantes: ParticipantesBloco;
  /** Há story ativa no álbum que o encontro abre. */
  aoVivo: boolean;
  recorrencia: RecorrenciaEvento | null;
};

export type EventoDetalhe = Omit<Evento, "albuns"> & {
  inscrito: boolean;
  inscritos: {total: number};
  avaliado: boolean;
  participantes: ParticipantesBloco;
  storiesAtivas: number;
  podePostarStory: boolean;
  recorrencia: RecorrenciaEvento | null;
  /** Sem `criadoPor`. */
  albuns: AlbumEventoPublico[];
  possoPublicarAlbum: boolean;
};

export const TIPOS_EVENTO: TipoEvento[] = [
  "moto_point",
  "moto_point_semanal",
  "track_day",
  "cafe_pilotos",
  "exposicao_custom",
  "festival",
  "beneficente",
  "festa_clube",
];

export const ACESSOS_EVENTO: AcessoEvento[] = ["gratis", "ingresso"];

export const ATRACOES_EVENTO: AtracaoEvento[] = [
  "estacionamento_monitorado",
  "musica_ao_vivo",
  "chopp_hamburguer",
  "bancada_ferramentas",
  "area_coberta",
];
