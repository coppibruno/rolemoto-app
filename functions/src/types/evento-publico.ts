import type {CriadorPublico, ParticipanteDestaque} from "./role-publico";
import type {AcessoEvento, TipoEvento} from "./evento";

export type {CriadorPublico, ParticipanteDestaque};

/** DTO sanitizado do convite — sem lat/lng, sem inscrição, sem PII extra. */
export type EventoPublico = {
  id: string;
  titulo: string;
  tipo: TipoEvento;
  fotoCapaUrl: string;
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
  acesso: AcessoEvento;
  localNome: string;
  localEndereco: string;
  informacoes: string;
  cancelada: boolean;
  /** Ausente em respostas antigas = aberto. */
  participacao?: "aberto" | "fechado" | "so_membros" | "membros_e_pedidos";
  /** Quem não entrou vê só o dia: sem horário e sem local. */
  horarioOculto?: boolean;
  /** Sigla do clube organizador, quando houver. */
  motoclubeSigla?: string | null;
  criador: CriadorPublico;
  participantes: {
    confirmados: number;
    destaques: ParticipanteDestaque[];
  };
};
