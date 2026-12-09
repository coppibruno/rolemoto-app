import type { TipoConta } from "./vinculo-mochilinha";
/** SPEC 078 — motoclube (espelho dos DTOs da API). */

export type PapelMotoclube = "lider" | "membro";

/** `users.motoclube` — resumo do clube ativo. */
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
  status: "ativo" | "arquivado";
};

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
  saidaOculta?: boolean;
};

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
  tenhoClube: boolean;
  admin: boolean;
};

export type PessoaMin = { uid: string; nome: string; apelido: string; fotoUrl: string };

export type ConviteMotoclubeItem = {
  id: string;
  status: "pendente";
  expiraEm: string;
  createdAt: string;
  motoclube: MotoclubeCard;
  convidadoPor: PessoaMin | null;
};

export type ConvitePendenteLider = {
  id: string;
  expiraEm: string;
  createdAt: string;
  convidado: PessoaMin;
};

export type Convidavel = PessoaMin & {
  moto: string;
  tipoConta: TipoConta;
  seguidoPorMim: boolean;
  membroDe: { sigla: string; slug: string } | null;
  convidado: boolean;
};

export type PaginaMembros = {
  itens: MembroPublico[];
  total: number;
  proximoCursor: string | null;
  souLider: boolean;
};

export type FiltroMembros = "todos" | "sigo" | "nao_sigo";

/** Clube no admin. */
export type MotoclubeAdmin = {
  id: string;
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
  liderId: string | null;
  semLider: boolean;
  totalMembros: number;
  status: "ativo" | "arquivado";
  lider: PessoaMin | null;
};

export type ItemGradeFoto = {
  id: string;
  fotoUrl: string;
  createdAt: string;
  autorUid: string;
  /** Quantidade de imagens (> 1 = carrossel). */
  totalFotos?: number;
};
