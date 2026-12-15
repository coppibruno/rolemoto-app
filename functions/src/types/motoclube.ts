import type {TipoConta} from "./vinculo-mochilinha";
/** SPEC 078 — motoclube, membros e convites. Datas em ISO. */

export type StatusMotoclube = "ativo" | "arquivado";

export type TipoClube = "motoclube" | "grupo";

export type PapelMotoclube = "lider" | "admin" | "membro";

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
  /** SPEC 086 — doc sem o campo vale `motoclube`. */
  tipo: TipoClube;
  chatAberto: boolean;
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
  tipo?: TipoClube;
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
  | "tipo"
  | "chatAberto"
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
  /** SPEC 086 */
  chatSilenciado: boolean;
  ultimaLeituraChatEm: string | null;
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
  tipo: TipoClube;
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
  /** Eu já tenho um Motoclube (este ou outro). */
  tenhoClube: boolean;
  admin: boolean;
  /** SPEC 086 */
  tipo: TipoClube;
  chatAberto: boolean;
  minhaSolicitacao: {status: StatusSolicitacaoClube; podeSolicitarEm?: string} | null;
  /** Solicitações pendentes (só líder e admin do Grupo). */
  solicitacoesPendentes: number;
};

/** SPEC 086 — solicitação de entrada no Grupo. */
export type StatusSolicitacaoClube =
  | "pendente"
  | "aprovada"
  | "recusada"
  | "cancelada"
  | "expirada";

export type SolicitacaoClube = {
  id: string;
  clubeId: string;
  usuarioId: string;
  mensagem: string | null;
  status: StatusSolicitacaoClube;
  respondidaPor: string | null;
  criadaEm: string;
  respondidaEm: string | null;
  expiraEm: string;
};

export type TipoMensagemClube = "normal" | "aviso" | "sistema";

export type EventoSistemaClube =
  | "role_criado"
  | "evento_criado"
  | "entrou"
  | "saiu"
  | "chat_aberto"
  | "chat_fechado";

export type AnexoAviso = {
  tipo: "role" | "evento";
  id: string;
  titulo: string;
  capaUrl: string | null;
  data: string;
};

/** Doc de `motoclubes/{id}/mensagens`. */
export type MensagemClube = {
  id: string;
  tipo: TipoMensagemClube;
  autorId: string | null;
  texto: string;
  evento: {tipo: EventoSistemaClube; refId?: string} | null;
  anexo: AnexoAviso | null;
  cientes: string[];
  apagada: boolean;
  apagadaPor: string | null;
  criadaEm: string;
};

/** Doc `motoclubes/{id}/chat/estado`. */
export type EstadoChatClube = {
  ultimaMensagemEm: string | null;
  ultimaMensagemTexto: string;
  ultimaMensagemAutorId: string | null;
  ultimaMensagemTipo: TipoMensagemClube | null;
  ultimoAvisoId: string | null;
  ultimoAvisoEm: string | null;
  avisosHoje: {data: string; total: number};
};

/** Bloco `clubes` de `GET /conversas`. */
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
