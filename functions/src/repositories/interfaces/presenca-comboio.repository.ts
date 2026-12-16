import type {
  EpisodioPresenca,
  PosicaoPresenca,
  PresencaComboio,
} from "../../types/comboio";

/**
 * SPEC 072 — `rolespresenca` (id `{roleId}_{uid}`, índice `roleId`) e
 * `rolesavaliacao` (id `{roleId}`, trava da avaliação de afastamento).
 */
export interface PresencaComboioRepository {
  buscar(roleId: string, uid: string): Promise<PresencaComboio | null>;
  /** Liga o compartilhamento. Idempotente: mantém a posição se já existe. */
  ativar(roleId: string, uid: string, agoraIso: string): Promise<PresencaComboio>;
  /** Upsert da posição (mesmo id, não duplica). */
  gravarPosicao(roleId: string, uid: string, posicao: PosicaoPresenca): Promise<void>;
  /** SPEC 088: marca (ISO) ou limpa (`null`) a pausa. Sem presença, não faz nada. */
  definirPausa(roleId: string, uid: string, pausadoEm: string | null): Promise<void>;
  atualizarEpisodio(roleId: string, uid: string, episodio: EpisodioPresenca): Promise<void>;
  listarPorRole(roleId: string, limite?: number): Promise<PresencaComboio[]>;
  apagar(roleId: string, uid: string): Promise<void>;
  /** Também apaga a trava de `rolesavaliacao`. Devolve quantas presenças saíram. */
  apagarPorRole(roleId: string): Promise<number>;
  apagarPorUsuario(uid: string): Promise<number>;
  /**
   * Transação em `rolesavaliacao/{roleId}`: `true` só para quem ganhou a vez
   * (passou `intervaloMs` desde a última avaliação).
   */
  reservarAvaliacao(roleId: string, agoraMs: number, intervaloMs: number): Promise<boolean>;
}
