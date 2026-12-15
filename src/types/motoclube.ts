import type { TipoConta } from "./vinculo-mochilinha";
/** SPEC 078 — motoclube (espelho dos DTOs da API). */

export type TipoClube = "motoclube" | "grupo";

export type PapelMotoclube = "lider" | "admin" | "membro";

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
  tipo: TipoClube;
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
  /** SPEC 086 */
  tipo: TipoClube;
  chatAberto: boolean;
  minhaSolicitacao: { status: "pendente" | "recusada"; podeSolicitarEm?: string } | null;
  solicitacoesPendentes: number;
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
  meuPapel: PapelMotoclube | null;
};

/** SPEC 086 — pedido de entrada num Grupo. */
export type SolicitacaoClubeItem = PessoaMin & {
  moto: string;
  tipoConta: TipoConta;
  mensagem: string | null;
  criadaEm: string;
  expiraEm: string;
};

export type TipoMensagemClube = "normal" | "aviso" | "sistema";

export type AnexoAviso = {
  tipo: "role" | "evento";
  id: string;
  titulo: string;
  capaUrl: string | null;
  data: string;
};

export type MensagemClube = {
  id: string;
  tipo: TipoMensagemClube;
  autor: (PessoaMin & { papel: PapelMotoclube | null; cargo: string | null }) | null;
  texto: string;
  evento: { tipo: string; refId?: string } | null;
  anexo: AnexoAviso | null;
  apagada: boolean;
  criadaEm: string;
  cienteEu?: boolean;
  totalCientes?: number | null;
  totalMembros?: number | null;
};

export type EstadoChatClube = {
  clube: {
    id: string;
    slug: string;
    nome: string;
    sigla: string;
    brasaoUrl: string;
    tipo: TipoClube;
    totalMembros: number;
  };
  chatAberto: boolean;
  arquivado: boolean;
  meuPapel: PapelMotoclube;
  podeEscrever: boolean;
  podeAvisar: boolean;
  podeGerir: boolean;
  silenciado: boolean;
  ultimoAviso: { id: string; texto: string; criadaEm: string } | null;
};

export type ChatClubeResumo = {
  clubeId: string;
  slug: string;
  nome: string;
  sigla: string;
  brasaoUrl: string;
  tipo: TipoClube;
  ultimaMensagemTexto: string;
  ultimaMensagemEm: string | null;
  naoLidas: number;
  silenciado: boolean;
  arquivado: boolean;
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
