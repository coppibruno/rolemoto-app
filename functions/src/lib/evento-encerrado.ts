import type {Evento} from "../types/evento";
import {paredeSaoPauloParaDate, ymdSaoPaulo} from "./quando";

type Janela = Pick<Evento, "dataHoraAbertura" | "dataHoraEncerramento">;

/**
 * SPEC 092 AM2 — regra única de "evento encerrado".
 * Com encerramento vale o encerramento; sem ele, o evento vale até o fim do
 * dia da abertura (23:59:59.999 em São Paulo). Inscrição, Mapa, cupom,
 * histórico, avaliação e story usam esta função.
 */
export const fimDoEventoMs = (evento: Janela): number => {
  if (evento.dataHoraEncerramento) {
    const fim = Date.parse(evento.dataHoraEncerramento);
    if (Number.isFinite(fim)) return fim;
  }
  const abertura = new Date(evento.dataHoraAbertura);
  if (!Number.isFinite(abertura.getTime())) return NaN;
  return paredeSaoPauloParaDate(ymdSaoPaulo(abertura), 23, 59, 59, 0).getTime() + 999;
};

/** `true` quando `agora` passou do fim do evento. */
export const eventoEncerrado = (evento: Janela, agora: Date = new Date()): boolean => {
  const fim = fimDoEventoMs(evento);
  return Number.isFinite(fim) && fim < agora.getTime();
};
