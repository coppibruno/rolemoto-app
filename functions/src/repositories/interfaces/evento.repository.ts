import type {
  AlbumEvento,
  Evento,
  EventoCreate,
  EventoPublicacao,
} from "../../types/evento";

export type FiltroListagemEventos = {
  dataInicioIso: string;
  dataFimIso?: string;
};

export type ResultadoAdicionarAlbum =
  | {tipo: "ok"; album: AlbumEvento; notificou: boolean; evento: Evento}
  | {tipo: "limite"}
  | {tipo: "duplicado"};

export type ResultadoRemoverAlbum =
  | {tipo: "ok"; zerou: boolean; album: AlbumEvento; evento: Evento}
  | {tipo: "ausente"};

/**
 * Contrato de persistência de eventos.
 * A implementação atual usa Firestore; trocar o adapter não altera as rotas.
 */
export interface EventoRepository {
  criar(dados: EventoCreate): Promise<Evento>;
  /**
   * Grava `eventos/{id}` só quando o doc não existe.
   * `criado: false` quando o par série+data já estava no banco.
   */
  gravarSeAusente(
    id: string,
    dados: EventoCreate,
  ): Promise<{evento: Evento; criado: boolean}>;
  listarPorSerie(serieId: string): Promise<Evento[]>;
  atualizarOcorrencia(
    id: string,
    dados: EventoPublicacao,
  ): Promise<Evento | null>;
  marcarCancelada(id: string): Promise<Evento | null>;
  remover(id: string): Promise<void>;
  listarFuturos(filtros?: FiltroListagemEventos): Promise<Evento[]>;
  buscarPorId(id: string): Promise<Evento | null>;
  buscarPorIds(ids: string[]): Promise<Evento[]>;
  /** Abertura mais recente primeiro. O filtro “ao vivo” fica na aplicação. */
  listarPorLocalId(localId: string, limite: number): Promise<Evento[]>;
  atualizarLocalId(id: string, localId: string | null): Promise<Evento | null>;
  /** Eventos neste ponto continuam; o álbum deixa de ser o do local. */
  desvincularLocal(localId: string): Promise<number>;
  /** `true` quando esta chamada gravou o dia e deve disparar o push. */
  reservarPushDoDia(id: string, ymd: string): Promise<boolean>;
  /**
   * Ocorrências com abertura desde `desdeIso` e já encerradas em `agoraIso`.
   * Mais recentes primeiro. Limite aplicado depois do filtro de encerramento.
   */
  listarEncerradosRecentes(
    desdeIso: string,
    agoraIso: string,
    limite: number,
  ): Promise<Evento[]>;
  /** SPEC 091 AP6: define ou solta o dono do evento (`organizadorId`). */
  definirOrganizador(id: string, organizadorId: string | null): Promise<Evento | null>;
  listarPorOrganizador(organizadorId: string): Promise<Evento[]>;
  /** SPEC 091 AP12: eventos criados pela pessoa (índice em `criadorId`). */
  listarPorCriador(criadorId: string): Promise<Evento[]>;
  adicionarAlbum(
    id: string,
    url: string,
    criadoPor: string,
  ): Promise<ResultadoAdicionarAlbum | null>;
  removerAlbum(id: string, albumId: string): Promise<ResultadoRemoverAlbum | null>;
  /** Eventos com `impulsionamento.fim >= agora` (SPEC 089). O resto do filtro é em memória. */
  listarImpulsionadosAtivos(agora: Date): Promise<Evento[]>;
  /** `null` apaga o destaque. */
  definirImpulsionamento(
    id: string,
    dados: {inicio: string; fim: string; porUid: string} | null,
  ): Promise<Evento | null>;
  /** `null` remove o cupom. */
  definirCupomEvento(id: string, cupom: {ofertaId: string} | null): Promise<Evento | null>;
  /** Eventos com álbum, álbum mais recente primeiro (SPEC 087). */
  listarComAlbum(limite: number): Promise<Evento[]>;
}
