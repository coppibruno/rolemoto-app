import type {AcessoRole, RitmoRole, StatusRole} from "./role";
import type {TipoEvento} from "./evento";
import type {CategoriaCatalogo} from "./local";

export type StatusMeuRole = "pendente" | "confirmado" | "lider" | "concluido" | "recusado";

export type PapelMeuRole = "participante" | "organizador";

export type CriadorMeuRole = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
};

export type DestaqueParticipante = {
  uid: string;
  apelido: string;
  fotoUrl: string;
  iniciais: string;
};

export type MeuRoleItem = {
  roleId: string;
  titulo: string;
  descricao: string;
  fotoCapaUrl: string;
  ritmo: RitmoRole;
  acesso: AcessoRole;
  fixado: boolean;
  dataHoraSaida: string;
  /** Rolê fechado com pedido pendente/recusado: hora e saída escondidas. */
  saidaOculta?: true;
  localSaidaEndereco: string;
  localSaidaNome: string;
  destinoFinalEndereco: string;
  destinoFinalNome: string;
  distanciaRotaKm: number;
  /** Compara com o `meta.json` do pacote no celular, sem mandar o array. */
  pontosHash: string;
  status: StatusMeuRole;
  /** SPEC 071 — selo AO VIVO no card. Independe do `status` da garagem. */
  statusAoVivo: StatusRole;
  papel: PapelMeuRole;
  criador: CriadorMeuRole;
  participantes: {
    confirmados: number;
    destaques: DestaqueParticipante[];
  };
  pedidoCriadoEm: string | null;
  recusadoEm: string | null;
};

export type TelemetriaMeusRoles = {
  rolesFeitos: number;
  eventosParticipados: number;
  locaisFavoritos: number;
  gravados: number;
};

export type ContagensTipoGaragem = {
  roles: number;
  eventos: number;
  locais: number;
  gravados: number;
};

export type ContagensMeusRoles = {
  confirmados: number;
  aguardando: number;
  concluidos: number;
  recusados: number;
};

export type MeusRolesPayload = {
  itens: MeuRoleItem[];
  telemetria: TelemetriaMeusRoles;
  contagensTipo: ContagensTipoGaragem;
  contagens: ContagensMeusRoles;
};

export type StatusMeuEventoGaragem = "cancelado" | "confirmado" | "concluido";

export type MeuEventoGaragemItem = {
  eventoId: string;
  titulo: string;
  tipo: TipoEvento;
  fotoCapaUrl: string;
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
  localNome: string;
  localEndereco: string;
  status: StatusMeuEventoGaragem;
  inscritosTotal: number;
  avaliado: boolean;
  minhaAvaliacao: {
    nota: number;
    comentario: string;
    createdAt: string;
  } | null;
  notaMedia: number;
  totalAvaliacoes: number;
  /** SPEC 065 — há link de álbum publicado. */
  temAlbum: boolean;
  /** SPEC 091 AP9 — `ingresso` vira linha própria na Agenda. */
  acesso?: "gratis" | "ingresso";
};

export type MeusEventosGaragemPayload = {
  itens: MeuEventoGaragemItem[];
};

export type MeuLocalGaragemItem = {
  localId: string;
  nome: string;
  categoria: CategoriaCatalogo;
  endereco: string;
  fotoFachadaUrl: string;
  facilidadesResumo: string;
  favoritadoEm: string | null;
  visitadoEm: string | null;
  avaliado: boolean;
  minhaAvaliacao: {
    nota: number;
    comentario: string;
    fotosCount: number;
    createdAt: string;
  } | null;
  notaMedia: number;
  totalAvaliacoes: number;
};

export type MeusLocaisGaragemPayload = {
  itens: MeuLocalGaragemItem[];
};
