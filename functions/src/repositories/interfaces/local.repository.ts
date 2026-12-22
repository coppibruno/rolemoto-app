import type {Liberacao} from "../../types/liberacao";
import type {Local, LocalCreate, LocalPublicacao, TipoLocal} from "../../types/local";

/**
 * Contrato de persistência de locais oficiais.
 * A implementação atual usa Firestore; trocar o adapter não altera as rotas.
 */
export interface LocalRepository {
  criar(dados: LocalCreate): Promise<Local>;
  listar(): Promise<Local[]>;
  buscarPorId(id: string): Promise<Local | null>;
  buscarPorIds(ids: string[]): Promise<Local[]>;
  /** `true` quando esta chamada gravou o dia e deve disparar o push. */
  reservarPushDoDia(id: string, ymd: string): Promise<boolean>;
  /** `donoId` é interno: não entra em `Local`. Documento antigo sem o campo vale `null`. */
  buscarComDono(id: string): Promise<{local: Local; donoId: string | null} | null>;
  definirDono(id: string, donoId: string | null): Promise<void>;
  /** Liberação do painel completo (SPEC 092 AM15). Interna, como `donoId`. */
  buscarPlano(id: string): Promise<Liberacao | null>;
  definirPlano(id: string, plano: Liberacao | null): Promise<void>;
  /** Negócios com `plano.ativo` ligado (a validade é conferida por quem lê). */
  listarComPlano(): Promise<{id: string; nome: string; tipo: TipoLocal; plano: Liberacao}[]>;
  /** Negócios com dono, para o script de migração (Q19). */
  listarComDono(): Promise<{id: string; donoId: string; plano: Liberacao | null}[]>;
  /** Ordem por nome. */
  listarPorDono(donoId: string): Promise<{id: string; nome: string; tipo: TipoLocal}[]>;
  /** Edição do admin (SPEC 075). `null` se o documento não existe. */
  atualizar(
    id: string,
    dados: LocalPublicacao & {tipo: TipoLocal},
    /** Quando o nome mudou: grava `nomeAlteradoEm` e `nomeAlteradoPor` (SPEC 091 AP7). */
    opcoes?: {nomeAlteradoPor?: string},
  ): Promise<Local | null>;
  /** Pedido de endereço aprovado pelo admin (SPEC 091 AP7). */
  atualizarEndereco(id: string, dados: {endereco: string; lat: number; lng: number}): Promise<void>;
  remover(id: string): Promise<void>;
}
