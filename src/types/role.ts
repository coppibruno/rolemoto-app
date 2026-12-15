import type { BrasaoMotoclube } from "./motoclube";
import type { ParticipantesBloco } from "./participante";
import type { Pilotagem } from "./user";
import type { UsuarioRole } from "./usuario-role";

export type { UsuarioRole } from "./usuario-role";

export interface Localizacao {
  lat: number;
  lng: number;
  endereco: string;
  /** Apelido curto do ponto. Vazio = UI usa só o endereço. */
  nome: string;
}

export type RitmoRole = Pilotagem;

/** Aberto entra na hora; fechado passa pela fila do líder. */
export type AcessoRole = "aberto" | "fechado";

export const TETO_ROLES_FIXADOS = 12;

export interface Role {
  id: string;
  titulo: string;
  descricao: string;
  fotoCapaUrl: string;
  ritmo: RitmoRole;
  dataHoraSaida: string;
  localSaida: Localizacao;
  /** Na ordem da viagem, entre a saída e o destino. */
  paradas: Localizacao[];
  destinoFinal: Localizacao;
  /** Doc antigo lê `fechado`. Só se escolhe na criação. */
  acesso: AcessoRole;
  fixado: boolean;
  /** SPEC 076 — legado, sempre `null`. */
  dataHoraFimPrevisto: string | null;
  /** SPEC 076 — quando o líder tocou em "Iniciar rolê". */
  iniciadoEm: string | null;
  /** SPEC 076 — liga mapa do grupo, comboio e SOS. Só criador verificado. */
  localizacaoAoVivo: boolean;
  /** SPEC 071 — gravado por "Encerrar agora". */
  encerradoEm: string | null;
  criadorId: string;
  /** SPEC 078 — rolê do clube. */
  motoclubeId?: string | null;
  soMembros?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Faixa Rotas do perfil — `rolesFixados`. */
export type RoleFixadoResumo = {
  id: string;
  titulo: string;
  dataHoraSaida: string;
  fotoCapaUrl: string;
  acesso: AcessoRole;
};

export type RoleCriadorResumo = {
  uid: string;
  apelido: string;
  fotoUrl: string;
  seguidoPorMim?: boolean;
};

/** Item do feed — km até a saída + comprimento da rota + organizador. */
export type RoleFeedItem = Omit<Role, "paradas"> & {
  totalParadas: number;
  distanciaPartidaKm: number;
  distanciaRotaKm: number;
  criador: RoleCriadorResumo;
  participantes: ParticipantesBloco;
  /** SPEC 071 */
  status: StatusRole;
  /** SPEC 078 — brasão do clube ativo. */
  motoclube?: BrasaoMotoclube | null;
  /** Rolê fechado e piloto não aceito: hora e local de saída escondidos. */
  saidaOculta?: boolean;
  /** Situação do piloto neste rolê (Explorar mantém o card e mostra o estado). */
  minhaParticipacao?: "confirmado" | "pendente" | null;
};

export type RoleDetalhe = Role & {
  criador: RoleCriadorResumo;
  distanciaKm: number;
  participantes: { confirmados: number };
  minhaParticipacao: UsuarioRole | null;
  /** SPEC 071 */
  status: StatusRole;
  /** SPEC 078 */
  motoclube?: BrasaoMotoclube | null;
  /** Rolê fechado e piloto não aceito: hora e local de saída escondidos. */
  saidaOculta?: boolean;
};

export type RolePublicacao = Omit<
  Role,
    | "id"
  | "criadorId"
  | "createdAt"
  | "updatedAt"
  | "fixado"
  | "encerradoEm"
  | "iniciadoEm"
  | "dataHoraFimPrevisto"
>;

/** DTO de clone — GET /roles/:id/modelo. Sem participação nem timestamps. */
export type RoleModelo = {
  roleIdOrigem: string;
  titulo: string;
  descricao: string;
  fotoCapaUrl: string;
  ritmo: RitmoRole;
  localSaida: Localizacao;
  paradas: Localizacao[];
  destinoFinal: Localizacao;
  acesso: AcessoRole;
  horaSaida: string;
  /** ISO completo — clone ignora; edição pré-preenche data+hora */
  dataHoraSaida: string;
  /** SPEC 076 */
  localizacaoAoVivo?: boolean;
  /** SPEC 078 */
  motoclubeId?: string | null;
  soMembros?: boolean;
};

/** SPEC 071 — derivado do horário no servidor. */
export type StatusRole = "agendado" | "ao_vivo" | "encerrado";

/** SPEC 071 — `GET /roles/:id/ao-vivo`. */
export type RoleAoVivo = {
  status: StatusRole;
  agora: string;
  role: {
    id: string;
    titulo: string;
    fotoCapaUrl: string;
    dataHoraSaida: string;
    iniciadoEm: string | null;
    encerradoEm: string | null;
    localizacaoAoVivo: boolean;
    inicioAoVivo: string;
    fimAoVivo: string;
    localSaida: Localizacao;
    destinoFinal: Localizacao;
    criadorId: string;
  };
  souLider: boolean;
  flags: { comboio: boolean; sos: boolean };
};

/** SPEC 071 — `POST /roles/:id/encerrar`. */
export type RoleEncerrado = {
  id: string;
  status: StatusRole;
  encerradoEm: string;
};

export type RoleForm = RolePublicacao & { criadorId: string };

/** Banner "rolê ao vivo perto de você" — `GET /roles/ao-vivo-perto`. */
export type RoleAoVivoPerto = {
  id: string;
  titulo: string;
  fotoCapaUrl: string;
  /** Do ponto mais perto da rota (saída, paradas ou destino). */
  distanciaKm: number;
  localizacaoAoVivo: boolean;
  confirmados: number;
  criador: { apelido: string; fotoUrl: string };
};
