import {
  eventoRepository,
  serieEventoRepository,
  usuarioEventoRepository,
} from "../repositories";
import type {Evento} from "../types/evento";
import {erroDe, log} from "./log";
import {notificarEventoAlterado} from "./notificacoes";
import {cancelarTodas, encerrarSerie} from "./serie-evento-operacao";

const rotuloDia = (iso: string): string =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

/** Uids inscritos no evento, sem o ator (quem cancelou não precisa de aviso). */
export const inscritosDoEvento = async (
  eventoId: string,
  excluir?: string,
): Promise<string[]> => {
  const vinculos = await usuarioEventoRepository.listarPorEvento(eventoId);
  return [...new Set(vinculos.map((v) => v.usuarioId))].filter((uid) => uid && uid !== excluir);
};

const avisarCancelamento = async (evento: Evento, atorUid?: string): Promise<number> => {
  const inscritos = await inscritosDoEvento(evento.id, atorUid);
  if (inscritos.length === 0) return 0;
  try {
    await notificarEventoAlterado(
      inscritos,
      evento.id,
      "Evento cancelado",
      `O evento ${evento.titulo} foi cancelado.`,
    );
  } catch (error) {
    log.warn("Evento", "Aviso de cancelamento falhou", {eventoId: evento.id, ...erroDe(error)});
  }
  return inscritos.length;
};

/**
 * SPEC 092 AM7 — cancela o evento (mantém o documento, com `cancelada`),
 * solta os lembretes e avisa os inscritos. Falha no aviso não desfaz o cancelamento.
 */
export const cancelarEventoComAviso = async (
  evento: Evento,
  atorUid?: string,
): Promise<Evento | null> => {
  await cancelarTodas(evento);
  const cancelado = evento.cancelada ?
    evento :
    await eventoRepository.marcarCancelada(evento.id);
  const avisados = evento.cancelada ? 0 : await avisarCancelamento(evento, atorUid);
  log.info("Evento", "Evento cancelado", {eventoId: evento.id, avisados});
  return cancelado;
};

/**
 * SPEC 093 AB4 — clube arquivado: cancela os eventos futuros (com aviso aos
 * inscritos) e encerra os encontros semanais do clube. Os passados ficam.
 */
export const cancelarEventosFuturosDoClube = async (clubeId: string): Promise<number> => {
  const futuros = (await eventoRepository.listarFuturos()).filter(
    (evento) => evento.motoclubeId === clubeId && !evento.cancelada,
  );
  let total = 0;
  for (const evento of futuros) {
    if (evento.serieId) {
      await avisarCancelamento(evento);
    } else {
      await cancelarEventoComAviso(evento);
    }
    total += 1;
  }
  const series = (await serieEventoRepository.listar(500)).filter(
    (serie) => serie.motoclubeId === clubeId && serie.status !== "encerrada",
  );
  for (const serie of series) {
    await encerrarSerie(serie.id);
  }
  log.info("Evento", "Eventos do clube arquivado cancelados", {clubeId, total});
  return total;
};

/** Mudou data ou horário: avisa os inscritos (SPEC 092 AM7, item 4). */
export const avisarEventoRemarcado = async (
  evento: Evento,
  atorUid?: string,
): Promise<void> => {
  const inscritos = await inscritosDoEvento(evento.id, atorUid);
  if (inscritos.length === 0) return;
  try {
    await notificarEventoAlterado(
      inscritos,
      evento.id,
      "Evento mudou de horário",
      `${evento.titulo} agora é em ${rotuloDia(evento.dataHoraAbertura)}.`,
    );
  } catch (error) {
    log.warn("Evento", "Aviso de remarcação falhou", {eventoId: evento.id, ...erroDe(error)});
  }
};
