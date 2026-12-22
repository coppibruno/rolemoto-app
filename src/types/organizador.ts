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
  /** Permissões pedidas e ainda não decididas (SPEC 091 Q17). */
  pedePermissoes?: PermissaoOrganizador[];
  /** Mostra o Instagram no perfil público (SPEC 091 Q25). */
  instagramPublico?: boolean;
  /** Painel completo liberado à mão pelo admin (SPEC 091 Q27). */
  plano?: { ativo: boolean; liberadoPor: string; liberadoEm: string; ate?: string | null } | null;
};

/** Perfil público: só organizador aprovado. */
export type OrganizadorPublico = {
  empresa: string;
  instagram: string | null;
  fotografo?: boolean;
  /** Tem `criarEvento`: o selo continua "Organizador · nome". */
  organizaEventos?: boolean;
  soFotografo?: boolean;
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
};

export type DecisaoOrganizador = {
  status: StatusOrganizador;
  permissoes: PermissaoOrganizador[];
  empresa: string;
  instagram: string | null;
  motivo: string | null;
};
