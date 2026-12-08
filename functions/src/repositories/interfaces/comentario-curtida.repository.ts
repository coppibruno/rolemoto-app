import type {ResultadoCurtida} from "../../types/atividade";

/**
 * Conversa do comentário: foto (`userspostcomentario`) ou item do Início
 * (`atividadecomentario`).
 */
export type OrigemComentario = "post" | "atividade";

/**
 * Curtidas de comentário (`comentariocurtida`). O total fica no próprio
 * comentário (`totalCurtidas`), atualizado na mesma transação.
 */
export interface ComentarioCurtidaRepository {
  curtir(
    origem: OrigemComentario,
    comentarioId: string,
    usuarioId: string,
  ): Promise<ResultadoCurtida>;
  descurtir(
    origem: OrigemComentario,
    comentarioId: string,
    usuarioId: string,
  ): Promise<ResultadoCurtida>;
  /** Ids (dentre `comentarioIds`) que o uid curtiu. */
  curtidasDe(
    origem: OrigemComentario,
    usuarioId: string,
    comentarioIds: string[],
  ): Promise<Set<string>>;
  /** Curtidas de um comentário apagado. */
  apagarDoComentario(origem: OrigemComentario, comentarioId: string): Promise<void>;
  /** Exclusão da conta: desfaz as curtidas do uid (e ajusta os totais). */
  limparPorUsuario(usuarioId: string): Promise<void>;
}
