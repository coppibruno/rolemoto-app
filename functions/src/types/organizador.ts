/**
 * SPEC 080 — organizador de eventos, motoclube, loja ou empresa.
 * O papel vive em `users/{uid}.organizador`, à parte do `tipoConta`:
 * um piloto (com moto) também pode ser organizador.
 */

import type {Liberacao} from "./liberacao";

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
  /**
   * Permissões que a pessoa pediu (SPEC 091 Q17); some quando o admin decide.
   * Dado antigo `pedeFotografo: true` é lido como `["fotografo"]`.
   */
  pedePermissoes?: PermissaoOrganizador[];
  /** Mostra o Instagram no perfil público (SPEC 091 Q25). Ausente = `false`. */
  instagramPublico: boolean;
  /** Painel completo do organizador, liberado à mão pelo admin (SPEC 091 Q27). */
  plano?: Liberacao | null;
}

/** O que vai para o Firestore (datas como string ISO ou timestamp). */
export type OrganizadorGravado = Omit<Organizador, "pedidoEm" | "decididoEm"> & {
  pedidoEm: unknown;
  decididoEm: unknown;
};

/** Selo público: só organizador aprovado. */
export type OrganizadorPublico = {
  empresa: string;
  /** Só vem preenchido quando a pessoa marcou "Mostrar no meu perfil". */
  instagram: string | null;
  fotografo: boolean;
  /** Tem `criarEvento`: o selo público continua "Organizador · nome". */
  organizaEventos: boolean;
  /** Só tem `fotografo`: o selo vira "Fotógrafo · @insta" e o perfil se chama "Perfil". */
  soFotografo: boolean;
};

export type PedidoOrganizador = {
  empresa: string;
  instagram: string | null;
  /** Caixa "Mostrar no meu perfil" (SPEC 091 Q25); padrão ligado. */
  instagramPublico: boolean;
  /** Chips do pedido (SPEC 091 AP5). Vazio só em cliente antigo. */
  permissoes: PermissaoOrganizador[];
};
