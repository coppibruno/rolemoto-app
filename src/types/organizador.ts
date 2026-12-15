/** SPEC 080 — organizador de eventos, motoclube, loja ou empresa. */

export type PermissaoOrganizador =
  | "criarLocal"
  | "criarServico"
  | "criarEvento"
  | "criarMotoclube"
  | "fotografo";

export type StatusOrganizador = "pendente" | "aprovado" | "recusado";

export type Organizador = {
  status: StatusOrganizador;
  empresa: string;
  /** Usuário do Instagram, sem `@`. */
  instagram: string | null;
  permissoes: PermissaoOrganizador[];
  motivo: string | null;
  pedidoEm: string | null;
  decididoEm: string | null;
  decididoPor: string | null;
  origemLider: boolean;
  pedeFotografo?: boolean;
};

/** Perfil público: só organizador aprovado. */
export type OrganizadorPublico = {
  empresa: string;
  instagram: string | null;
  fotografo?: boolean;
};

/** Item da tela `/admin/organizadores`. */
export type ItemOrganizadorAdmin = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  tipoConta: string;
  moto: string;
  organizador: Organizador;
  /** `verificadoLocalizacaoAoVivo`: criar rolê com localização ao vivo. */
  aoVivo: boolean;
};

export type DecisaoOrganizador = {
  status: StatusOrganizador;
  permissoes: PermissaoOrganizador[];
  empresa: string;
  instagram: string | null;
  motivo: string | null;
  aoVivo: boolean;
};
