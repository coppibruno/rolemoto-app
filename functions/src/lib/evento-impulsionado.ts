import type {Evento} from "../types/evento";
import {fimDoEventoMs} from "./evento-encerrado";
import {haversineKm} from "./geo";

/** Mesmo raio do feed "perto de você" (front: `RAIO_PERTO_KM`). */
export const RAIO_PERTO_KM = 100;

type Periodo = {inicio: string; fim: string};

export type EventoImpulsionavel = Pick<
  Evento,
  "id" | "titulo" | "local" | "cancelada" | "dataHoraAbertura" | "dataHoraEncerramento" |
  "participacao"
> & {impulsionamento?: (Periodo) | null};

type Ponto = {lat: number; lng: number};

export const terminoDoEvento = (
  evento: Pick<Evento, "dataHoraAbertura" | "dataHoraEncerramento">,
): number => fimDoEventoMs(evento);

const distancia = (a: Ponto, b: Ponto): number => haversineKm(a.lat, a.lng, b.lat, b.lng);

/** Período vigente, evento vivo (não cancelado nem encerrado) e sem sigilo. */
export const impulsionamentoAtivo = (evento: EventoImpulsionavel, agora: Date): boolean => {
  const imp = evento.impulsionamento;
  if (!imp) {
    return false;
  }
  const t = agora.getTime();
  if (!(Date.parse(imp.inicio) <= t && t < Date.parse(imp.fim))) {
    return false;
  }
  if (evento.cancelada || evento.participacao !== "aberto") {
    return false;
  }
  return terminoDoEvento(evento) >= t;
};

/**
 * Com ponto: o mais próximo dentro de `RAIO_PERTO_KM`, ou `null`.
 * Sem ponto: o de `inicio` mais antigo.
 */
export const escolherDestaque = <T extends EventoImpulsionavel>(
  ativos: T[],
  ponto: Ponto | null,
): T | null => {
  if (ponto) {
    let escolhido: T | null = null;
    let menor = Infinity;
    for (const evento of ativos) {
      const d = distancia(ponto, evento.local);
      if (d <= RAIO_PERTO_KM && d < menor) {
        menor = d;
        escolhido = evento;
      }
    }
    return escolhido;
  }
  let escolhido: T | null = null;
  for (const evento of ativos) {
    if (
      !evento.impulsionamento ||
      (escolhido?.impulsionamento &&
        Date.parse(evento.impulsionamento.inicio) >= Date.parse(escolhido.impulsionamento.inicio))
    ) {
      continue;
    }
    escolhido = evento;
  }
  return escolhido;
};

/** Outro evento impulsionado a menos de 100 km e com período sobreposto. */
export const conflitoRegiao = <T extends EventoImpulsionavel>(
  novo: {id: string; local: Ponto} & Periodo,
  outros: T[],
): T | null => {
  const inicio = Date.parse(novo.inicio);
  const fim = Date.parse(novo.fim);
  for (const outro of outros) {
    const imp = outro.impulsionamento;
    if (outro.id === novo.id || !imp) {
      continue;
    }
    const sobrepoe = inicio < Date.parse(imp.fim) && Date.parse(imp.inicio) < fim;
    if (sobrepoe && distancia(novo.local, outro.local) < RAIO_PERTO_KM) {
      return outro;
    }
  }
  return null;
};

/** `null` quando válido; senão a mensagem de erro (400). */
export const validarImpulsionamento = (
  periodo: {inicio: unknown; fim: unknown},
  evento: EventoImpulsionavel,
  agora: Date = new Date(),
): string | null => {
  if (typeof periodo.inicio !== "string" || typeof periodo.fim !== "string") {
    return "inicio e fim são obrigatórios";
  }
  const inicio = Date.parse(periodo.inicio);
  const fim = Date.parse(periodo.fim);
  if (Number.isNaN(inicio) || Number.isNaN(fim)) {
    return "inicio e fim inválidos";
  }
  if (fim <= inicio) {
    return "o fim precisa ser depois do início";
  }
  if (evento.cancelada) {
    return "este evento foi cancelado";
  }
  if (terminoDoEvento(evento) < agora.getTime()) {
    return "este evento já encerrou";
  }
  if (evento.participacao !== "aberto") {
    return "evento com sigilo não pode ser impulsionado";
  }
  if (fim > terminoDoEvento(evento)) {
    return "o destaque não pode passar do término do evento";
  }
  return null;
};
