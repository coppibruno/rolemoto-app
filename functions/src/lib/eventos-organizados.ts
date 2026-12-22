import type {Evento} from "../types/evento";
import {eventoEncerrado} from "./evento-encerrado";

/** SPEC 091 AP12 — uma linha de "Meus eventos" (Agenda › Organizo). */
export type ItemEventoOrganizado = {
  id: string;
  titulo: string;
  tipo: Evento["tipo"];
  fotoCapaUrl: string;
  localNome: string;
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
  cancelada: boolean;
  inscritos: number;
  /** Série semanal: a linha é a próxima data, não uma por semana. */
  serieId: string | null;
  semanal: boolean;
};

export type EventosOrganizados = {
  proximos: ItemEventoOrganizado[];
  semanais: ItemEventoOrganizado[];
  passados: ItemEventoOrganizado[];
};

type EventoBase = Pick<
  Evento,
  | "id" | "titulo" | "tipo" | "fotoCapaUrl" | "local" | "dataHoraAbertura"
  | "dataHoraEncerramento" | "cancelada" | "serieId" | "criadorId" | "motoclubeId"
  | "organizadorId"
>;

/**
 * Quem organiza: o dono (`organizadorId`); em evento de clube, o líder atual;
 * em evento sem clube, o criador (SPEC 093 AB4: mesmo sem a permissão hoje).
 */
export const organizaEvento = (
  evento: Pick<Evento, "criadorId" | "motoclubeId" | "organizadorId">,
  uid: string,
  clubeLideradoId: string | null,
): boolean => {
  if (evento.organizadorId === uid) return true;
  if (evento.motoclubeId) return clubeLideradoId === evento.motoclubeId;
  return evento.criadorId === uid;
};

const item = (
  evento: EventoBase,
  inscritos: Map<string, number>,
  semanal: boolean,
): ItemEventoOrganizado => ({
  id: evento.id,
  titulo: evento.titulo,
  tipo: evento.tipo,
  fotoCapaUrl: evento.fotoCapaUrl,
  localNome: evento.local?.nome ?? "",
  dataHoraAbertura: evento.dataHoraAbertura,
  dataHoraEncerramento: evento.dataHoraEncerramento,
  cancelada: evento.cancelada,
  inscritos: inscritos.get(evento.id) ?? 0,
  serieId: evento.serieId,
  semanal,
});

const porAbertura = (a: {dataHoraAbertura: string}, b: {dataHoraAbertura: string}): number =>
  a.dataHoraAbertura.localeCompare(b.dataHoraAbertura);

export const montarEventosOrganizados = (params: {
  uid: string;
  clubeLideradoId: string | null;
  eventos: EventoBase[];
  inscritos: Map<string, number>;
  agora?: Date;
}): EventosOrganizados => {
  const agora = params.agora ?? new Date();
  const unicos = new Map<string, EventoBase>();
  for (const evento of params.eventos) {
    if (!organizaEvento(evento, params.uid, params.clubeLideradoId)) continue;
    unicos.set(evento.id, evento);
  }

  const proximos: ItemEventoOrganizado[] = [];
  const passados: ItemEventoOrganizado[] = [];
  const series = new Map<string, EventoBase[]>();

  for (const evento of unicos.values()) {
    if (evento.serieId) {
      const lista = series.get(evento.serieId) ?? [];
      lista.push(evento);
      series.set(evento.serieId, lista);
      continue;
    }
    (eventoEncerrado(evento, agora) ? passados : proximos).push(
      item(evento, params.inscritos, false),
    );
  }

  const semanais: ItemEventoOrganizado[] = [];
  for (const ocorrencias of series.values()) {
    const ordenadas = [...ocorrencias].sort(porAbertura);
    const proxima = ordenadas.find(
      (o) => !o.cancelada && !eventoEncerrado(o, agora),
    );
    // Sem data futura: a série some daqui (as passadas entram em "passados" pela última).
    if (proxima) {
      semanais.push(item(proxima, params.inscritos, true));
    } else {
      passados.push(item(ordenadas[ordenadas.length - 1], params.inscritos, true));
    }
  }

  proximos.sort(porAbertura);
  semanais.sort(porAbertura);
  passados.sort((a, b) => porAbertura(b, a));
  return {proximos, semanais, passados: passados.slice(0, 50)};
};
