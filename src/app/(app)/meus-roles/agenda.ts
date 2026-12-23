import type { MeuEventoGaragemItem, MeuRoleItem } from "@/types/meus-roles";
import { HORA_OCULTA } from "@/lib/sigilo-saida";
import { hrefDetalheEvento, hrefMeuRole } from "./constants";

/** SPEC 091 AP9 — a Agenda: uma lista por data com rolês, pedidos e eventos inscritos. */

const TZ = "America/Sao_Paulo";

export type TipoLinhaAgenda = "role" | "aguardando" | "evento" | "ingresso";

export type LinhaAgenda = {
  chave: string;
  tipo: TipoLinhaAgenda;
  titulo: string;
  /** "06:30", ou o aviso de sigilo. */
  hora: string;
  href: string;
  quandoMs: number;
  aoVivo: boolean;
};

export type DiaAgenda = {
  ymd: string;
  rotulo: string;
  linhas: LinhaAgenda[];
};

export const SELO_LINHA_AGENDA: Record<TipoLinhaAgenda, string> = {
  role: "Rolê",
  aguardando: "Aguardando",
  evento: "Evento",
  ingresso: "Ingresso",
};

const ymdSaoPaulo = (data: Date): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(data);

const somarDiasYmd = (ymd: string, dias: number): string => {
  const [ano, mes, dia] = ymd.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
};

const hora = (iso: string): string =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));

/** "Hoje", "Amanhã" ou "Sex, 19/12". */
export const rotuloDiaAgenda = (ymd: string, agora: Date): string => {
  const hoje = ymdSaoPaulo(agora);
  if (ymd === hoje) return "Hoje";
  if (ymd === somarDiasYmd(hoje, 1)) return "Amanhã";
  const data = new Date(`${ymd}T12:00:00-03:00`);
  const semana = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "short" })
    .format(data)
    .replace(".", "");
  const diaMes = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
  }).format(data);
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${diaMes}`;
};

const linhaDeRole = (item: MeuRoleItem): LinhaAgenda | null => {
  const aoVivo = item.statusAoVivo === "ao_vivo";
  // A API marca "concluido" na hora da saída; ao vivo o rolê ainda está acontecendo.
  const rodando = item.status === "concluido" && aoVivo;
  if (
    item.status !== "confirmado" &&
    item.status !== "lider" &&
    item.status !== "pendente" &&
    !rodando
  ) {
    return null;
  }
  const quandoMs = Date.parse(item.dataHoraSaida);
  if (Number.isNaN(quandoMs)) return null;
  return {
    chave: `role-${item.roleId}`,
    tipo: item.status === "pendente" ? "aguardando" : "role",
    titulo: item.titulo,
    hora: item.saidaOculta ? HORA_OCULTA : hora(item.dataHoraSaida),
    href: hrefMeuRole(item),
    quandoMs,
    aoVivo,
  };
};

const linhaDeEvento = (item: MeuEventoGaragemItem): LinhaAgenda | null => {
  if (item.status !== "confirmado") return null;
  const quandoMs = Date.parse(item.dataHoraAbertura);
  if (Number.isNaN(quandoMs)) return null;
  return {
    chave: `evento-${item.eventoId}`,
    tipo: item.acesso === "ingresso" ? "ingresso" : "evento",
    titulo: item.titulo,
    hora: hora(item.dataHoraAbertura),
    href: hrefDetalheEvento(item.eventoId),
    quandoMs,
    aoVivo: false,
  };
};

/** Quanto tempo depois do início um rolê ou evento ainda é "de hoje" na lista. */
const FOLGA_MS = 6 * 60 * 60 * 1000;

/**
 * Junta rolês confirmados, pedidos aguardando e eventos inscritos que ainda não
 * passaram, agrupa por dia e ordena pelo horário.
 */
export const montarAgenda = (
  roles: readonly MeuRoleItem[],
  eventos: readonly MeuEventoGaragemItem[],
  agora: Date = new Date(),
): DiaAgenda[] => {
  const corte = agora.getTime() - FOLGA_MS;
  const linhas = [
    ...roles.map(linhaDeRole),
    ...eventos.map(linhaDeEvento),
  ].filter((linha): linha is LinhaAgenda => linha !== null && (linha.quandoMs >= corte || linha.aoVivo));

  linhas.sort((a, b) => a.quandoMs - b.quandoMs);
  const dias: DiaAgenda[] = [];
  for (const linha of linhas) {
    const ymd = ymdSaoPaulo(new Date(linha.quandoMs));
    const ultimo = dias[dias.length - 1];
    if (ultimo && ultimo.ymd === ymd) {
      ultimo.linhas.push(linha);
    } else {
      dias.push({ ymd, rotulo: rotuloDiaAgenda(ymd, agora), linhas: [linha] });
    }
  }
  return dias;
};
