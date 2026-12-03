import type {MedalhaTelemetria} from "../../types/conquista";
import type {
  RoleTelemetria,
  RoleTelemetriaNovo,
  RoleTelemetriaPatch,
} from "../../types/role-telemetria";

export interface RoleTelemetriaRepository {
  criar(dados: RoleTelemetriaNovo): Promise<RoleTelemetria>;
  buscarPorId(id: string): Promise<RoleTelemetria | null>;
  listarPorUsuario(
    usuarioId: string,
    /** `roleId` (SPEC 072): só as gravações vinculadas àquele rolê. */
    opcoes?: {limite?: number; roleId?: string},
  ): Promise<RoleTelemetria[]>;
  /** SPEC 076 — gravações de todos os participantes de um rolê (sem índice composto). */
  listarPorRole(roleId: string, limite: number): Promise<RoleTelemetria[]>;
  contarPorUsuario(usuarioId: string): Promise<number>;
  atualizar(id: string, dados: RoleTelemetriaPatch): Promise<RoleTelemetria | null>;
  /** Grava a lista inteira; `criar` já deixa `[]`. */
  atualizarMedalhas(id: string, medalhas: MedalhaTelemetria[]): Promise<void>;
  excluir(id: string): Promise<void>;
}
