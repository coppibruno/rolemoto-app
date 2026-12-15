/**
 * SPEC 080 — organizador de eventos, motoclube, loja ou empresa.
 * O papel vive em `users/{uid}.organizador`, à parte do `tipoConta`:
 * um piloto (com moto) também pode ser organizador.
 */

export type PermissaoOrganizador =
  | "criarLocal"
  | "criarServico"
  | "criarEvento"
  | "criarMotoclube"
  | "fotografo";

export const PERMISSOES_ORGANIZADOR: readonly PermissaoOrganizador[] = [
  "criarLocal",
  "criarServico",
  "criarEvento",
  "criarMotoclube",
  "fotografo",
];

export type StatusOrganizador = "pendente" | "aprovado" | "recusado";

export const STATUS_ORGANIZADOR: readonly StatusOrganizador[] = [
  "pendente",
  "aprovado",
  "recusado",
];

export interface Organizador {
  status: StatusOrganizador;
  /** Nome da empresa, marca, evento ou clube. */
  empresa: string;
  /** Usuário do Instagram, sem `@`. */
  instagram: string | null;
  permissoes: PermissaoOrganizador[];
  /** Motivo opcional de uma recusa; vai na notificação. */
  motivo: string | null;
  pedidoEm: string | null;
  decididoEm: string | null;
  /** uid do admin, ou `"script"` / `"lideranca"`. */
  decididoPor: string | null;
  /**
   * `criarEvento` veio de ser líder de motoclube. Sair da liderança tira a
   * permissão; qualquer edição do admin zera a marca (vira manual).
   */
  origemLider: boolean;
  /** Pediu a permissão `fotografo` (SPEC 087); some quando o admin decide. */
  pedeFotografo?: boolean;
}

/** O que vai para o Firestore (datas como string ISO ou timestamp). */
export type OrganizadorGravado = Omit<Organizador, "pedidoEm" | "decididoEm"> & {
  pedidoEm: unknown;
  decididoEm: unknown;
};

/** Selo público: só organizador aprovado. */
export type OrganizadorPublico = {
  empresa: string;
  instagram: string | null;
  fotografo: boolean;
};
