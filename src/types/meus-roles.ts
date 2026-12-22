import type { AcessoRole, RitmoRole, StatusRole } from "./role";
import type { TipoEvento } from "./evento";
import type { CategoriaCatalogo } from "./local";

export type StatusMeuRole = "pendente" | "confirmado" | "lider" | "concluido" | "recusado";

export type AbaMeusRoles = "proximos" | "confirmados" | "aguardando" | "concluidos" | "recusados";

export type AbaTipoGaragem = "roles" | "eventos" | "locais" | "gravados";

export type PillAvaliacaoGaragem = "todos" | "aguardando_avaliacao" | "avaliados";

export type RecorteLocaisGaragem = "favoritos" | "visitados";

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
  saidaOculta?: boolean;
  localSaidaEndereco: string;
  localSaidaNome: string;
  destinoFinalEndereco: string;
  destinoFinalNome: string;
  distanciaRotaKm: number;
  /** Hash da saída, paradas e destino — compara com o pacote no celular. */
  pontosHash: string;
  status: StatusMeuRole;
  /** SPEC 071 — selo AO VIVO; independe do `status` da garagem. */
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
  /** Há link de álbum publicado (SPEC 065). Docs antigos / API antiga = false. */
  temAlbum?: boolean;
  /** Ausente em resposta antiga = grátis. `ingresso` ganha selo próprio na Agenda (AP9). */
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

export type FiltrosMeusRoles = {
  aba: AbaMeusRoles;
  ritmo: RitmoRole | "todas";
  papel: PapelMeuRole | "todos";
};
