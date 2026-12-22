import type {SituacaoConvites} from "../../types/convite-evento";

/**
 * Convite de evento (`usersconviteevento`). A transação e a limpeza ficam aqui.
 */
export interface ConviteEventoRepository {
  presentes(
    convidanteId: string,
    eventoId: string,
    uids: string[],
  ): Promise<SituacaoConvites>;
  criar(
    convidanteId: string,
    eventoId: string,
    convidadoIds: string[],
  ): Promise<string[]>;
  /** SPEC 091 AP13: convites do evento e quem foi convidado (sem repetição). */
  resumoDoEvento(eventoId: string): Promise<{enviados: number; convidadoIds: string[]}>;
  limparPorUsuario(uid: string): Promise<void>;
  removerPorEvento(eventoId: string): Promise<number>;
}
