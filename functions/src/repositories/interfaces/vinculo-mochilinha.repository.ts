import type {
  PapelVinculo,
  ResultadoAceiteVinculo,
  StatusVinculoMochilinha,
  VinculoMochilinha,
  VinculoMochilinhaCreate,
  VinculoMochilinhaPatch,
} from "../../types/vinculo-mochilinha";

/**
 * Vínculo mochilinha ↔ piloto (`vinculosmochilinha`, SPEC 070).
 * Índices: `mochilinhaId + status` e `pilotoId + status`.
 */
export interface VinculoMochilinhaRepository {
  /** Nasce `pendente`. */
  criar(dados: VinculoMochilinhaCreate): Promise<VinculoMochilinha>;
  buscarPorId(id: string): Promise<VinculoMochilinha | null>;
  /** Sem `status`, devolve todos os do lado. */
  listarPorMochilinha(
    uid: string,
    status?: StatusVinculoMochilinha[],
  ): Promise<VinculoMochilinha[]>;
  listarPorPiloto(
    uid: string,
    status?: StatusVinculoMochilinha[],
  ): Promise<VinculoMochilinha[]>;
  /** Os dois lados juntos, mais recentes primeiro. */
  listarPorUsuario(
    uid: string,
    status?: StatusVinculoMochilinha[],
  ): Promise<VinculoMochilinha[]>;
  /**
   * Grava o patch se o status do doc ainda está em `statusEsperado`.
   * `null` quando o doc sumiu ou mudou de status no meio.
   */
  atualizar(
    id: string,
    patch: VinculoMochilinhaPatch,
    statusEsperado: StatusVinculoMochilinha[],
  ): Promise<VinculoMochilinha | null>;
  /**
   * Aceite em transação: falha se a mochilinha já tem outro `ativo`.
   * Os outros pedidos `pendente` dela viram `encerrado` (sem push).
   */
  aceitar(id: string, agoraIso: string): Promise<ResultadoAceiteVinculo>;
  /** Vínculo `ativo` entre dois uids, em qualquer ordem. */
  ativoEntre(uidA: string, uidB: string): Promise<VinculoMochilinha | null>;
  /** Vínculos `ativo` em que qualquer dos uids é mochilinha ou piloto. */
  ativosDe(uids: string[]): Promise<VinculoMochilinha[]>;
  /**
   * Encerra os vínculos vivos (`pendente`/`ativo`) do uid.
   * `papel` limita a um lado; sem ele, os dois.
   * Devolve como estavam antes, para avisar a outra parte.
   */
  encerrarDoUsuario(
    uid: string,
    agoraIso: string,
    papel?: PapelVinculo,
  ): Promise<VinculoMochilinha[]>;
}
