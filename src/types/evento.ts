import type { ParticipantesBloco } from "./participante";
import type { OfertaVigenteResumo } from "./oferta-local";
import type { Localizacao } from "./role";

export type TipoEvento =
  | "moto_point"
  | "track_day"
  | "cafe_pilotos"
  | "exposicao_custom"
  | "festival"
  | "beneficente"
  | "festa_clube";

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
> & { cupomEvento?: { ofertaId: string } };

export type RecorrenciaEvento = {
  serieId: string;
  diaSemana: number;
  rotulo: string;
};

/** Cupom do evento no feed (SPEC 089): só informa, o estabelecimento controla a retirada. */
export type CupomEventoResumo = {
  titulo: string;
};

/** Cupom do evento no detalhe. `codigo`/`regra` só no dia, para quem confirmou presença. */
export type CupomEventoDetalhe = {
  titulo: string;
  tipo: "preco" | "percentual" | "brinde";
  valor: number | null;
  codigo: string | null;
  regra: string | null;
  valeDe: string;
  valeAte: string;
};

export type ImpulsionamentoEvento = {
  inicio: string;
  fim: string;
  porUid: string;
  atualizadoEm: string;
};

export type EventoFeedItem = Evento & {
  /** Evento impulsionado: vem primeiro e não se repete na lista (SPEC 089). */
  destaque?: boolean;
  cupom?: CupomEventoResumo | null;
  ofertaLocal?: OfertaVigenteResumo | null;
  distanciaKm: number;
  inscrito: boolean;
  avaliado: boolean;
  participantes: ParticipantesBloco;
  aoVivo: boolean;
  recorrencia: RecorrenciaEvento | null;
};

export type EventoDetalhe = Evento & {
  cupom?: CupomEventoDetalhe | null;
  ofertaLocal?: OfertaVigenteResumo | null;
  /** Só para admin. */
  impulsionamento?: ImpulsionamentoEvento | null;
  destaqueAtivo?: boolean;
  /** Admin ou dono do local do evento. */
  possoConfigurarCupom?: boolean;
  cupomConfig?: { ofertaId: string } | null;
  inscrito: boolean;
  inscritos: { total: number };
  avaliado: boolean;
  participantes: ParticipantesBloco;
  storiesAtivas: number;
  podePostarStory: boolean;
  recorrencia: RecorrenciaEvento | null;
  albuns: AlbumEventoPublico[];
  possoPublicarAlbum: boolean;
  /** Admin, ou o líder atual do clube do evento: apagar, ajustar a data, encontro semanal. */
  possoGerenciar?: boolean;
  /** Organiza de verdade (não só admin): vê "Você organiza" e não se inscreve. */
  souOrganizador?: boolean;
  motoclube?: MotoclubeOrganizador | null;
  /** SPEC 091 AP6: dono do evento vindo das sugestões. Separado de `criadorId`. */
  organizadorId?: string | null;
  /** Evento da fila de sugestões ainda sem dono: "Este evento é seu?" pode aparecer. */
  semDono?: boolean;
  pedidoDonoPendente?: boolean;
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
