import type {Evento} from "../types/evento";
import {paredeSaoPauloParaDate, ymdSaoPaulo} from "./quando";
import {terminoDoEvento} from "./evento-impulsionado";

export type ErroCupom = {status: 400 | 403; erro: string};

/** `null` quando válido. */
export const validarCupomEvento = (
  cupom: {ofertaId: unknown},
  evento: Pick<Evento, "serieId" | "localId">,
  oferta: {localId: string; ativa: boolean} | null,
  editor: {admin: boolean; donoDoLocal: boolean},
): ErroCupom | null => {
  if (!editor.admin && !editor.donoDoLocal) {
    return {status: 403, erro: "Só o admin ou o dono do local configura o cupom do evento"};
  }
  if (evento.serieId) {
    return {status: 400, erro: "Evento recorrente não tem cupom do evento"};
  }
  if (!evento.localId) {
    return {status: 400, erro: "O cupom do evento precisa de um local cadastrado"};
  }
  if (typeof cupom.ofertaId !== "string" || !oferta || oferta.localId !== evento.localId ||
    !oferta.ativa) {
    return {status: 400, erro: "Escolha uma oferta ativa do local do evento"};
  }
  return null;
};

type Janela = Pick<Evento, "dataHoraAbertura" | "dataHoraEncerramento">;

/** Do início do dia da abertura (São Paulo) até o fim do evento. */
export const codigoVisivel = (evento: Janela, agora: Date): boolean => {
  const inicioDoDia = paredeSaoPauloParaDate(ymdSaoPaulo(new Date(evento.dataHoraAbertura)));
  const t = agora.getTime();
  return t >= inicioDoDia.getTime() && t <= terminoDoEvento(evento);
};

/** Da abertura ao fim do evento (Q18). Só exibição. */
export const cupomValendo = (evento: Janela, agora: Date): boolean => {
  const t = agora.getTime();
  return t >= Date.parse(evento.dataHoraAbertura) && t <= terminoDoEvento(evento);
};
