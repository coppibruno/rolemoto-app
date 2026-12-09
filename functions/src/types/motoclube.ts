import type {TipoConta} from "./vinculo-mochilinha";
/** SPEC 078 — motoclube, membros e convites. Datas em ISO. */

export type StatusMotoclube = "ativo" | "arquivado";

export type PapelMotoclube = "lider" | "membro";

export type StatusMembroMotoclube = "ativo" | "encerrado";

export type MotivoEncerramentoMembro =
  | "saiu"
  | "removido"
  | "arquivado"
  | "conta_apagada";

export type StatusConviteMotoclube =
  | "pendente"
  | "aceito"
  | "recusado"
  | "cancelado"
  | "expirado";

/** Doc de `motoclubes`. */
export type Motoclube = {
  id: string;
  slug: string;
  nome: string;
  nomeBusca: string;
  sigla: string;
  siglaBusca: string;
  brasaoUrl: string;
  capaUrl: string | null;
  cidade: string;
  uf: string;
  sedeLat: number | null;
  sedeLng: number | null;
  anoFundacao: number | null;
  descricao: string;
  instagram: string | null;
  liderId: string | null;
  semLider: boolean;
  totalMembros: number;
  totalRolesRealizados: number;
  kmJuntos: number;
  status: StatusMotoclube;
  criadoPor: string;
  createdAt: string;
  updatedAt: string;
  arquivadoEm: string | null;
};

/** Campos que o admin informa ao criar (já validados). */
export type MotoclubeCreate = {
  slug: string;
  nome: string;
  sigla: string;
  brasaoUrl: string;
  capaUrl: string | null;
  cidade: string;
  uf: string;
  sedeLat: number | null;
  sedeLng: number | null;
  anoFundacao: number | null;
  descricao: string;
  instagram: string | null;
  liderId: string;
  criadoPor: string;
};

/** Edição de dados do clube (admin: tudo; líder: brasão, capa, descrição, Instagram). */
export type MotoclubePatch = Partial<Pick<
  Motoclube,
  | "slug"
  | "nome"
  | "sigla"
  | "brasaoUrl"
  | "capaUrl"
  | "cidade"
  | "uf"
  | "sedeLat"
  | "sedeLng"
  | "anoFundacao"
  | "descricao"
  | "instagram"
>>;

/** Doc de `membrosmotoclube`. Id fixo `{motoclubeId}_{usuarioId}`. */
export type MembroMotoclube = {
  id: string;
  motoclubeId: string;
  usuarioId: string;
  papel: PapelMotoclube;
  cargo: string | null;
  status: StatusMembroMotoclube;
  motivoEncerramento: MotivoEncerramentoMembro | null;
  entrouEm: string;
  encerradoEm: string | null;
  nomeBusca: string;
};

/** Doc de `convitesmotoclube`. */
export type ConviteMotoclube = {
  id: string;
  motoclubeId: string;
  convidadoId: string;
  convidadoPor: string;
  status: StatusConviteMotoclube;
  expiraEm: string;
  createdAt: string;
  respondidoEm: string | null;
};

/** `users.motoclube` — resumo denormalizado para selo e brasão. */
export type MotoclubeUsuario = {
  id: string;
  slug: string;
  nome: string;
  sigla: string;
  brasaoUrl: string;
  papel: PapelMotoclube;
  cargo: string | null;
};

/** Brasão pequeno ao lado do nome nas listas. */
export type BrasaoMotoclube = {
  slug: string;
  sigla: string;
  brasaoUrl: string;
};

/** Card de clube em `/motoclubes` e no admin. */
export type MotoclubeCard = {
  id: string;
  slug: string;
  nome: string;
  sigla: string;
  brasaoUrl: string;
  cidade: string;
  uf: string;
  totalMembros: number;
  distanciaKm: number | null;
  semLider: boolean;
  status: StatusMotoclube;
};

/** Pessoa na lista de membros e no card do líder. */
export type MembroPublico = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  moto: string;
  tipoConta: TipoConta;
  papel: PapelMotoclube;
  cargo: string | null;
  entrouEm: string;
  seguidoPorMim: boolean;
};

export type RoleMotoclubeResumo = {
  id: string;
  titulo: string;
  fotoCapaUrl: string;
  dataHoraSaida: string;
  saidaNome: string;
  destinoNome: string;
  soMembros: boolean;
  confirmados: number;
  /** Rolê fechado e leitor não aceito: hora e local de saída escondidos. */
  saidaOculta?: true;
};

/** `GET /motoclubes/:slug`. */
export type PaginaMotoclube = {
  id: string;
  slug: string;
  nome: string;
  sigla: string;
  brasaoUrl: string;
  capaUrl: string | null;
  cidade: string;
  uf: string;
  anoFundacao: number | null;
  descricao: string;
  instagram: string | null;
  semLider: boolean;
  totalMembros: number;
  totalRolesRealizados: number;
  kmJuntos: number;
  lider: MembroPublico | null;
  membrosAmostra: MembroPublico[];
  proximosRoles: RoleMotoclubeResumo[];
  meuPapel: PapelMotoclube | null;
  /** Eu já tenho clube (este ou outro). */
  tenhoClube: boolean;
  admin: boolean;
};

export type ConviteMotoclubeItem = {
  id: string;
  status: StatusConviteMotoclube;
  expiraEm: string;
  createdAt: string;
  motoclube: MotoclubeCard;
  convidadoPor: {uid: string; nome: string; apelido: string; fotoUrl: string} | null;
};

export type ConvitePendenteLider = {
  id: string;
  expiraEm: string;
  createdAt: string;
  convidado: {uid: string; nome: string; apelido: string; fotoUrl: string};
};

export type SubtipoNotificacaoMotoclube = "convite" | "aceito" | "lideranca";
