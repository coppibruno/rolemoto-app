import {ymdSaoPaulo} from "./quando";
import type {Localizacao, Role} from "../types/role";

/**
 * Rolê fechado: o horário e o ponto de encontro só aparecem para o líder e
 * para quem ele já aceitou. Os outros veem o dia, as paradas e o destino.
 */
export const TEXTO_LOCAL_OCULTO = "Local revelado após a aprovação";

type Coord = {lat: number; lng: number};

/** `true` quando quem lê ainda não pode ver hora e local de saída. */
export const saidaReservada = (
  role: Pick<Role, "acesso" | "criadorId">,
  uid: string | null | undefined,
  aceito: boolean,
): boolean =>
  role.acesso === "fechado" && !aceito && (!uid || role.criadorId !== uid);

/** Dia da saída ao meio-dia de São Paulo — mantém a ordem e o dia, some a hora. */
export const diaDaSaida = (iso: string): string => {
  const instante = new Date(iso);
  if (Number.isNaN(instante.getTime())) {
    return iso;
  }
  return new Date(`${ymdSaoPaulo(instante)}T12:00:00-03:00`).toISOString();
};

/** Primeiro ponto visível da rota — o mapa começa nele no lugar da saída. */
export const primeiroPontoVisivel = (role: {
  paradas?: Coord[];
  destinoFinal: Coord;
}): Coord => role.paradas?.[0] ?? role.destinoFinal;

/** Saída trocada pelo primeiro ponto visível, sem nome nem endereço reais. */
export const localSaidaOculto = (role: {
  paradas?: Coord[];
  destinoFinal: Coord;
}): Localizacao => {
  const ponto = primeiroPontoVisivel(role);
  return {lat: ponto.lat, lng: ponto.lng, nome: "", endereco: TEXTO_LOCAL_OCULTO};
};

type RotaComSaida = {
  dataHoraSaida: string;
  localSaida: Localizacao;
  paradas?: Coord[];
  destinoFinal: Coord;
};

/** Aplica o sigilo num DTO com o formato do rolê. */
export const ocultarSaida = <T extends RotaComSaida>(
  dto: T,
): T & {saidaOculta: true} => ({
    ...dto,
    dataHoraSaida: diaDaSaida(dto.dataHoraSaida),
    localSaida: localSaidaOculto(dto),
    saidaOculta: true,
  });
