import type {PosicaoSos, Sos, SosCreate, SosResposta} from "../../types/sos";

/**
 * SPEC 073 — `rolessos`. Id automático.
 * Índices: `roleId + status + createdAt desc`, `roleId + usuarioId`.
 */
export interface SosRepository {
  criar(dados: SosCreate): Promise<Sos>;
  buscarPorId(id: string): Promise<Sos | null>;
  /** Todos os SOS do usuário no rolê (abertos e resolvidos). */
  listarDoUsuarioNoRole(roleId: string, usuarioId: string): Promise<Sos[]>;
  /** Mais recentes primeiro. */
  listarDoRole(
    roleId: string,
    status: "aberto" | "resolvido",
    limite: number,
  ): Promise<Sos[]>;
  /** Novo disparo com SOS aberto: atualiza `ultimoEnvioEm`, `envios` e a posição (se veio). */
  registrarReenvio(id: string, posicao: PosicaoSos | null): Promise<Sos | null>;
  /** Idempotente: `mudou = false` quando já estava resolvido. */
  resolver(
    id: string,
    por: string | null,
  ): Promise<{sos: Sos; mudou: boolean} | null>;
  /** Encerramento do rolê: abertos → resolvido (`resolvidoPor = null`). */
  resolverAbertosDoRole(roleId: string): Promise<number>;
  /** Encerramento do rolê: apaga lat/lng/precisão de todos os SOS do rolê. */
  apagarCoordenadasDoRole(roleId: string): Promise<number>;
}

/** SPEC 073 — `rolessosresposta`. Id `{sosId}_{uid}`. */
export interface SosRespostaRepository {
  /** Idempotente por usuário: `criada = false` se já existia. */
  registrarIndo(
    sos: Pick<Sos, "id" | "roleId">,
    usuarioId: string,
  ): Promise<{resposta: SosResposta; criada: boolean}>;
  /** Respostas agrupadas por `sosId`, mais antigas primeiro. */
  listarDosSos(sosIds: string[]): Promise<Map<string, SosResposta[]>>;
}
