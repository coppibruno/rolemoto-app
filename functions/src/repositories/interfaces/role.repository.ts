import type {AlbumEvento} from "../../types/evento";
import type {Role, RoleCreate, RoleUpdate, RitmoRole} from "../../types/role";

export type ResultadoAdicionarAlbumRole =
  | {tipo: "ok"; album: AlbumEvento; role: Role}
  | {tipo: "limite"}
  | {tipo: "duplicado"};

export type ResultadoRemoverAlbumRole =
  | {tipo: "ok"; album: AlbumEvento; role: Role}
  | {tipo: "ausente"};

export type CriteriosListagemRoles = {
  dataInicioIso: string;
  dataFimIso?: string;
  ritmo?: RitmoRole;
};

/**
 * Contrato de persistência de rolês.
 * A implementação atual usa Firestore; trocar o adapter não altera as rotas.
 */
export interface RoleRepository {
  listar(criterios: CriteriosListagemRoles): Promise<Role[]>;
  listarPorCriador(criadorId: string): Promise<Role[]>;
  buscarPorId(id: string): Promise<Role | null>;
  buscarPorIds(ids: string[]): Promise<Role[]>;
  criar(dados: RoleCreate): Promise<Role>;
  atualizar(id: string, dados: RoleUpdate): Promise<Role | null>;
  /** SPEC 078 — rolês do clube, `dataHoraSaida` asc. */
  listarPorMotoclube(motoclubeId: string): Promise<Role[]>;
  /** Faixa Rotas: `dataHoraSaida` desc. */
  listarFixadosPorCriador(criadorId: string, limite: number): Promise<Role[]>;
  /** Fixar conta os outros fixados do criador na mesma transação. Desfixar não tem teto. */
  fixarDentroDoTeto(
    id: string,
    fixado: boolean,
    teto: number,
  ): Promise<"ok" | "teto" | "ausente">;
  remover(id: string): Promise<boolean>;
  adicionarAlbum(
    id: string,
    url: string,
    criadoPor: string,
  ): Promise<ResultadoAdicionarAlbumRole | null>;
  removerAlbum(id: string, albumId: string): Promise<ResultadoRemoverAlbumRole | null>;
  /** Rolês com álbum, álbum mais recente primeiro (SPEC 087). */
  listarComAlbum(limite: number): Promise<Role[]>;
}
