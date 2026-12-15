import type { ParticipantesBloco } from "./participante";
import type { Localizacao } from "./role";

export type TipoEvento =
  | "moto_point"
  | "track_day"
  | "cafe_pilotos"
  | "exposicao_custom";

export type AcessoEvento = "gratis" | "ingresso";

/** Quem pode participar. Ausente em respostas antigas = aberto. */
export type ParticipacaoEvento = "aberto" | "fechado" | "so_membros" | "membros_e_pedidos";

/** Situação de quem lê: define o botão de participar. */
export type SituacaoEvento = "inscrito" | "pendente" | "recusado" | "entrar" | "pedir" | "bloqueado";

export type AtracaoEvento =
  | "estacionamento_monitorado"
  | "musica_ao_vivo"
  | "chopp_hamburguer"
  | "bancada_ferramentas"
  | "area_coberta";

export type AutorAlbumPublico = {
  uid: string;
  apelido: string;
  fotoUrl: string;
};

export type AlbumEventoPublico = {
  id: string;
  url: string;
  createdAt: string;
  autor?: AutorAlbumPublico | null;
  possoRemover?: boolean;
};

export type FotografoEventoPublico = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
};

export interface Evento {
  id: string;
  titulo: string;
  tipo: TipoEvento;
  local: Localizacao;
  localId: string | null;
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
  acesso: AcessoEvento;
  linkIngresso: string | null;
  atracoes: AtracaoEvento[];
  fotoCapaUrl: string;
  informacoes: string;
  criadorId: string;
  /** Motoclube organizador; `null` (ou ausente em respostas antigas) = sem clube. */
  motoclubeId?: string | null;
  participacao?: ParticipacaoEvento;
  /** Quem ainda não entrou vê só o dia: sem horário, local e recados. */
  horarioOculto?: boolean;
  situacao?: SituacaoEvento;
  /** Sigla do clube organizador (lista). */
  motoclubeSigla?: string | null;
  serieId: string | null;
  ocorrenciaYmd: string | null;
  ocorrenciaAjustada: boolean;
  cancelada: boolean;
  fotografoId?: string | null;
  albumNotificado?: boolean;
  notaMedia: number;
  totalAvaliacoes: number;
  recomendacoesComboio: number;
  createdAt: string;
  updatedAt: string;
}

export type EventoPublicacao = Omit<
  Evento,
  | "id"
  | "criadorId"
  | "createdAt"
  | "updatedAt"
  | "notaMedia"
  | "totalAvaliacoes"
  | "recomendacoesComboio"
  | "serieId"
  | "ocorrenciaYmd"
  | "ocorrenciaAjustada"
  | "cancelada"
>;

export type RecorrenciaEvento = {
  serieId: string;
  diaSemana: number;
  rotulo: string;
};

export type EventoFeedItem = Evento & {
  distanciaKm: number;
  inscrito: boolean;
  avaliado: boolean;
  participantes: ParticipantesBloco;
  aoVivo: boolean;
  recorrencia: RecorrenciaEvento | null;
};

export type EventoDetalhe = Evento & {
  inscrito: boolean;
  inscritos: { total: number };
  avaliado: boolean;
  participantes: ParticipantesBloco;
  storiesAtivas: number;
  podePostarStory: boolean;
  recorrencia: RecorrenciaEvento | null;
  fotografo: FotografoEventoPublico | null;
  albuns: AlbumEventoPublico[];
  possoPublicarAlbum: boolean;
  possoGerenciarFotografo: boolean;
  /** Admin, ou o líder atual do clube do evento: apagar, ajustar a data, encontro semanal. */
  possoGerenciar?: boolean;
  motoclube?: MotoclubeOrganizador | null;
  /** Criador do fechado / líder atual em "membros + pedidos". */
  possoAprovar?: boolean;
  pedidosPendentes?: number;
};

export type MotoclubeOrganizador = {
  id: string;
  slug: string;
  nome: string;
  sigla: string;
  brasaoUrl: string;
};
