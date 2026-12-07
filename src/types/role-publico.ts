import type { AcessoRole, Localizacao, RitmoRole, StatusRole } from "./role";

export type CriadorPublico = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  moto: string;
};

export type ParticipanteDestaque = {
  iniciais: string;
  fotoUrl: string;
  moto: string;
};

/** SPEC 078 — rolê `soMembros`: o link público só traz o resumo. */
export type RoleExclusivoPublico = {
  id: string;
  titulo: string;
  fotoCapaUrl: string;
  dataHoraSaida: string;
  /** Rolê fechado: só o dia, sem a hora. */
  saidaOculta?: boolean;
  exclusivoMotoclube: { slug: string; sigla: string; brasaoUrl: string };
};

export type RolePublico = {
  id: string;
  titulo: string;
  descricao: string;
  fotoCapaUrl: string;
  ritmo: RitmoRole;
  acesso: AcessoRole;
  dataHoraSaida: string;
  /** SPEC 076 */
  localizacaoAoVivo: boolean;
  /** SPEC 071 — "Rolê acontecendo agora". */
  status: StatusRole;
  localSaidaEndereco: string;
  destinoFinalEndereco: string;
  localSaidaNome: string;
  destinoFinalNome: string;
  localSaidaLat: number;
  localSaidaLng: number;
  destinoFinalLat: number;
  destinoFinalLng: number;
  paradas: Localizacao[];
  distanciaKm: number;
  /** Rolê fechado: hora e local de saída só depois da aprovação. */
  saidaOculta?: boolean;
  criador: CriadorPublico;
  participantes: {
    confirmados: number;
    destaques: ParticipanteDestaque[];
  };
};
