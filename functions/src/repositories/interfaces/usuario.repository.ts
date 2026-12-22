import type {AgregadoCheckinUsuario} from "../../types/checkin-local";
import type {
  CamposBusca,
  CamposBuscaLidos,
  PessoaBusca,
} from "../../types/seguir";
import type {Usuario, UsuarioCreate, UsuarioUpdate} from "../../types/usuario";
import type {Organizador, StatusOrganizador} from "../../types/organizador";

/**
 * Contrato de persistência de usuários.
 * A implementação atual usa Firestore; trocar o adapter não altera as rotas.
 */
export interface UsuarioRepository {
  buscarPorId(uid: string): Promise<Usuario | null>;
  buscarPorIds(uids: string[]): Promise<Usuario[]>;
  buscarPorApelido(apelido: string): Promise<Usuario[]>;
  buscarAgregadoCheckin(uid: string): Promise<AgregadoCheckinUsuario | null>;
  salvarAgregadoCheckin(
    uid: string,
    dados: AgregadoCheckinUsuario,
  ): Promise<void>;
  criar(
    uid: string,
    dados: UsuarioCreate,
    busca: CamposBusca,
  ): Promise<Usuario>;
  atualizar(
    uid: string,
    dados: UsuarioUpdate,
    busca: CamposBusca,
  ): Promise<Usuario | null>;
  /** SPEC 079 (sirene) — liga/desliga a sirene do push `sos`. */
  definirSosSirene(uid: string, valor: boolean): Promise<Usuario | null>;
  definirMarketplaceMensagens(uid: string, valor: boolean): Promise<Usuario | null>;
  definirFotosEventos(uid: string, valor: boolean): Promise<Usuario | null>;
  definirAparecerNosRankings(uid: string, valor: boolean): Promise<Usuario | null>;
  remover(uid: string): Promise<boolean>;
  /** SPEC 076 — só o admin chama. */
  definirVerificadoLocalizacao(
    uid: string,
    ativo: boolean,
    adminUid: string,
  ): Promise<Usuario | null>;
  /** SPEC 080 — grava (ou apaga, com `null`) `users.organizador`. */
  definirOrganizador(uid: string, org: Organizador | null): Promise<Usuario | null>;
  listarOrganizadores(status: StatusOrganizador): Promise<Usuario[]>;
  contarOrganizadores(status: StatusOrganizador): Promise<number>;
  /** uids com `admin: true` (avisos de novo pedido). */
  listarAdmins(): Promise<string[]>;
  lerCamposBusca(uid: string): Promise<CamposBuscaLidos | null>;
  gravarCamposBusca(uid: string, campos: CamposBusca): Promise<void>;
  buscarPorPrefixo(termo: string): Promise<PessoaBusca[]>;
}
