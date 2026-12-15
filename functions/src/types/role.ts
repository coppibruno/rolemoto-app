import type {ParticipantesBloco} from "./participante";
import type {UsuarioRole} from "./usuario-role";
import type {AlbumEvento} from "./evento";

export type RitmoRole = "tranquila" | "moderada" | "agressiva";

/** Aberto entra na hora; fechado passa pela fila do líder. */
export type AcessoRole = "aberto" | "fechado";

export const TETO_ROLES_FIXADOS = 12;

export interface Localizacao {
  lat: number;
  lng: number;
  endereco: string;
  /** Apelido curto do ponto. Vazio = UI usa só o endereço. */
  nome: string;
}

/** Rolê de moto — sem tipos do Firebase. Datas em ISO. */
export interface Role {
  id: string;
  titulo: string;
  descricao: string;
  fotoCapaUrl: string;
  ritmo: RitmoRole;
  dataHoraSaida: string;
  localSaida: Localizacao;
  /** Na ordem da viagem, entre a saída e o destino. Doc antigo lê `[]`. */
  paradas: Localizacao[];
  destinoFinal: Localizacao;
  /** Doc antigo sem o campo lê `fechado`. Só muda na criação. */
  acesso: AcessoRole;
  /** Na faixa Rotas do perfil do criador. Ausente lê `false`. */
  fixado: boolean;
  /** SPEC 076 — legado: não é mais gravado nem validado. Sempre `null`. */
  dataHoraFimPrevisto: string | null;
  /** SPEC 076 — quando o líder tocou em "Iniciar rolê". `null` = vale a saída. */
  iniciadoEm: string | null;
  iniciadoPor: string | null;
  /** SPEC 076 — só criador verificado marca. Libera comboio, mapa e SOS. */
  localizacaoAoVivo: boolean;
  /** SPEC 071 — gravado por `POST /roles/:id/encerrar`. */
  encerradoEm: string | null;
  criadorId: string;
  /** SPEC 078 — rolê do clube. Ausente/`null` = rolê comum. */
  motoclubeId?: string | null;
  /** SPEC 078 — só membros do clube veem e participam. */
  soMembros?: boolean;
  /** Álbuns externos (SPEC 087 estendida): só rolê aberto e sem clube. Ausente = `[]`. */
  albuns?: AlbumEvento[];
  /** ISO do álbum mais recente. Ausente/`null` = sem álbum. */
  ultimoAlbumEm?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Faixa Rotas — `GET /perfil` e `GET /usuarios/:uid`. */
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
  seguidoPorMim: boolean;
};

/** Item do feed — km até a saída + comprimento da rota + organizador. Sem o array de paradas. */
export type RoleFeedItem = Omit<Role, "paradas"> & {
  totalParadas: number;
  distanciaPartidaKm: number;
  distanciaRotaKm: number;
  criador: RoleCriadorResumo;
  participantes: ParticipantesBloco;
  /** SPEC 071 */
  status: StatusRole;
  /** Rolê fechado e leitor não aceito: hora e local de saída escondidos. */
  saidaOculta?: true;
};

/** Detalhe do rolê — GET /roles/:id. */
export type RoleDetalhe = Role & {
  criador: RoleCriadorResumo;
  distanciaKm: number;
  participantes: {confirmados: number};
  minhaParticipacao: UsuarioRole | null;
  /** SPEC 071 */
  status: StatusRole;
  /** Rolê fechado e leitor não aceito: hora e local de saída escondidos. */
  saidaOculta?: true;
};

/** Campos que o PUT pode trocar — `acesso` e `fixado` ficam de fora. */
export type RolePublicacao = Omit<
  Role,
  | "id"
  | "criadorId"
  | "createdAt"
  | "updatedAt"
  | "acesso"
  | "fixado"
  | "encerradoEm"
  | "iniciadoEm"
  | "iniciadoPor"
  | "albuns"
  | "ultimoAlbumEm"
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
  /** SPEC 076 — o clone leva a marca; o PUT só aceita se o criador for verificado. */
  localizacaoAoVivo: boolean;
  /** SPEC 078 */
  motoclubeId?: string | null;
  soMembros?: boolean;
};

export type RoleCreate = RolePublicacao & {criadorId: string; acesso: AcessoRole};
/** `encerradoEm` só muda no encerrar (grava) e ao remarcar a saída (zera). */
export type RoleUpdate = Partial<RolePublicacao> & {
  encerradoEm?: string | null;
  iniciadoEm?: string | null;
  iniciadoPor?: string | null;
};

/** SPEC 071 — derivado do horário, nunca gravado. */
export type StatusRole = "agendado" | "ao_vivo" | "encerrado";

/** SPEC 071 — `GET /roles/:id/ao-vivo` (central do rolê). */
export type RoleAoVivo = {
  status: StatusRole;
  /** Relógio do servidor, para o front alinhar a contagem. */
  agora: string;
  role: {
    id: string;
    titulo: string;
    fotoCapaUrl: string;
    dataHoraSaida: string;
    iniciadoEm: string | null;
    encerradoEm: string | null;
    localizacaoAoVivo: boolean;
    /** Início da janela ao vivo (início manual ou a saída). */
    inicioAoVivo: string;
    /** Fim efetivo (previsão, padrão ou encerramento). */
    fimAoVivo: string;
    localSaida: Localizacao;
    destinoFinal: Localizacao;
    criadorId: string;
  };
  souLider: boolean;
  /** Já considera a marca do rolê (SPEC 076). */
  flags: {comboio: boolean; sos: boolean};
};

/** Banner "rolê ao vivo perto de você" — `GET /roles/ao-vivo-perto`. */
export type RoleAoVivoPerto = {
  id: string;
  titulo: string;
  fotoCapaUrl: string;
  /** Do ponto mais perto da rota (saída, paradas ou destino). */
  distanciaKm: number;
  localizacaoAoVivo: boolean;
  confirmados: number;
  criador: {apelido: string; fotoUrl: string};
};
