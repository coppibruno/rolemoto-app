import type { AmostraTrecho } from "@/types/conquista";
import type { PausaTelemetria, TracadoSegmento } from "@/types/role-telemetria";
import {
  estadoCalculoInicial,
  processarPontos,
  type EstadoCalculo,
  type PontoGps,
} from "./calcular-metricas";
import {
  codificarPolyline,
  codificarVelocidades,
  decodificarPolyline,
  decodificarVelocidades,
} from "./tracado";

/**
 * SPEC 088 — pausar e retomar a gravação. Funções puras: o adapter nativo
 * guarda o estado em `Preferences` e chama estas para montar o rolê.
 */

/** Q4: teto da gravação, pausas incluídas (7 dias corridos). */
export const LIMITE_GRAVACAO_MS = 7 * 24 * 60 * 60 * 1000;
/** Q5: com 12 h pausado, lembrete local "Retomar ou finalizar?". */
export const LEMBRETE_PAUSA_MS = 12 * 60 * 60 * 1000;
/** §3.2: teto de pausas guardadas no rolê. */
export const MAX_PAUSAS = 200;

/** Pausa local (epoch ms). `fim: null` = pausa em aberto. */
export type PausaLocal = {
  inicio: number;
  fim: number | null;
  lat: number;
  lng: number;
};

export type EstadoPausa = {
  /** epoch ms; `null` = gravando. */
  pausadoEm: number | null;
  /** Soma das pausas já encerradas. */
  tempoPausadoMs: number;
  pausas: PausaLocal[];
  /** Índice do segmento ativo (0, 1, 2…). */
  segmentoAtual: number;
};

export const estadoPausaInicial = (): EstadoPausa => ({
  pausadoEm: null,
  tempoPausadoMs: 0,
  pausas: [],
  segmentoAtual: 0,
});

/** Sessões gravadas antes da SPEC 088 não têm os campos. */
export const lerEstadoPausa = (bruto: Partial<EstadoPausa>): EstadoPausa => ({
  pausadoEm: typeof bruto.pausadoEm === "number" ? bruto.pausadoEm : null,
  tempoPausadoMs: Math.max(0, Number(bruto.tempoPausadoMs) || 0),
  pausas: Array.isArray(bruto.pausas) ? bruto.pausas : [],
  segmentoAtual: Math.max(0, Number(bruto.segmentoAtual) || 0),
});

type ComCalculo = Pick<EstadoCalculo, "ultimo" | "paradoDesde">;

/**
 * Fecha o segmento e abre a pausa. Zera `ultimo`/`paradoDesde` para o
 * primeiro ponto depois de retomar não somar distância contra o de antes (Q3).
 * Já pausado: devolve o mesmo estado.
 */
export const pausar = <T extends EstadoPausa & ComCalculo>(
  estado: T,
  agora: number,
  posicao: { lat: number; lng: number } | null,
): T => {
  if (estado.pausadoEm !== null) return estado;
  const lugar = posicao ?? estado.ultimo ?? { lat: 0, lng: 0 };
  return {
    ...estado,
    pausadoEm: agora,
    pausas: [
      ...estado.pausas,
      { inicio: agora, fim: null, lat: lugar.lat, lng: lugar.lng },
    ],
    ultimo: null,
    paradoDesde: null,
  };
};

/** Fecha a pausa aberta, soma em `tempoPausadoMs` e abre o próximo segmento. */
export const retomar = <T extends EstadoPausa>(estado: T, agora: number): T => {
  if (estado.pausadoEm === null) return estado;
  const fim = Math.max(agora, estado.pausadoEm);
  return {
    ...estado,
    pausadoEm: null,
    tempoPausadoMs: estado.tempoPausadoMs + (fim - estado.pausadoEm),
    pausas: estado.pausas.map((p) => (p.fim === null ? { ...p, fim } : p)),
    segmentoAtual: estado.segmentoAtual + 1,
  };
};

/** Pausa aberta conta até `ateMs` (o encerramento). */
export const fecharPausas = (pausas: PausaLocal[], ateMs: number): PausaLocal[] =>
  pausas.map((p) => (p.fim === null ? { ...p, fim: Math.max(ateMs, p.inicio) } : p));

const duracaoPausasMs = (pausas: PausaLocal[], ateMs: number): number =>
  fecharPausas(pausas, ateMs).reduce(
    (soma, p) => soma + Math.max(0, Math.min(p.fim ?? ateMs, ateMs) - p.inicio),
    0,
  );

/** Q2: relógio menos a soma das pausas (aberta conta até `encerradoEm`). */
export const tempoAtivoSegundos = (
  iniciadoEm: string,
  encerradoEm: string,
  pausas: PausaLocal[],
): number => {
  const fimMs = Date.parse(encerradoEm);
  const relogio = Math.max(0, fimMs - Date.parse(iniciadoEm));
  return Math.max(0, Math.floor((relogio - duracaoPausasMs(pausas, fimMs)) / 1000));
};

export const tempoPausadoSegundos = (
  encerradoEm: string,
  pausas: PausaLocal[],
): number => Math.floor(duracaoPausasMs(pausas, Date.parse(encerradoEm)) / 1000);

/** Cronômetro da tela: tempo ativo até agora (congela na pausa). */
export const tempoAtivoAteAgoraMs = (
  iniciadoEmMs: number,
  estado: Pick<EstadoPausa, "pausadoEm" | "tempoPausadoMs">,
  agora: number,
): number => {
  const ate = estado.pausadoEm ?? agora;
  return Math.max(0, ate - iniciadoEmMs - estado.tempoPausadoMs);
};

/** Índice do segmento de um instante; `null` se cai dentro de uma pausa. */
export const segmentoDoInstante = (t: number, pausas: PausaLocal[]): number | null => {
  let segmento = 0;
  for (const p of pausas) {
    if (t < p.inicio) return segmento;
    if (p.fim === null || t < p.fim) return null;
    segmento += 1;
  }
  return segmento;
};

/**
 * Agrupa os pontos por segmento ativo. O buffer nativo é um arquivo só: o
 * segmento sai do instante do ponto contra as pausas. Ponto dentro de uma
 * pausa some; segmento vazio some.
 */
export const separarSegmentos = (
  pontos: PontoGps[],
  pausas: PausaLocal[],
): PontoGps[][] => {
  if (pausas.length === 0) return pontos.length > 0 ? [pontos] : [];
  const grupos = new Map<number, PontoGps[]>();
  for (const ponto of pontos) {
    const seg = segmentoDoInstante(ponto.t, pausas);
    if (seg === null) continue;
    const lista = grupos.get(seg);
    if (lista) lista.push(ponto);
    else grupos.set(seg, [ponto]);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, lista]) => lista)
    .filter((lista) => lista.length > 0);
};

/** Soma os segmentos sem ligar um ao outro (Q3: a pausa não soma distância). */
export const juntarEstados = (estados: EstadoCalculo[]): EstadoCalculo => {
  if (estados.length === 0) return estadoCalculoInicial();
  const ultimoEstado = estados[estados.length - 1];
  return estados.reduce<EstadoCalculo>(
    (acc, e) => ({
      distanciaKm: acc.distanciaKm + e.distanciaKm,
      velocidadeMaxKmh: Math.max(acc.velocidadeMaxKmh, e.velocidadeMaxKmh),
      velocidadeAtualKmh: ultimoEstado.velocidadeAtualKmh,
      somaVelocidadesKmh: acc.somaVelocidadesKmh + e.somaVelocidadesKmh,
      quantidadeVelocidades: acc.quantidadeVelocidades + e.quantidadeVelocidades,
      tempoMovimentoSegundos: acc.tempoMovimentoSegundos + e.tempoMovimentoSegundos,
      primeiro: acc.primeiro ?? e.primeiro,
      ultimo: e.ultimo ?? acc.ultimo,
      paradoDesde: ultimoEstado.paradoDesde,
      velocidadesRecentesKmh: ultimoEstado.velocidadesRecentesKmh ?? [],
    }),
    estadoCalculoInicial(),
  );
};

/** `processarPontos` por segmento, somado. Sem pausas é igual ao original. */
export const processarComPausas = (
  pontos: PontoGps[],
  pausas: PausaLocal[],
): EstadoCalculo =>
  pausas.length === 0
    ? processarPontos(pontos)
    : juntarEstados(separarSegmentos(pontos, pausas).map(processarPontos));

/** Q13: `tracado` legado com todos os segmentos em sequência. */
export const concatenarTracados = (
  segmentos: TracadoSegmento[],
): { polyline: string; velocidades: string } => {
  const pontos: { lat: number; lng: number }[] = [];
  const velocidades: number[] = [];
  for (const seg of segmentos) {
    const coords = decodificarPolyline(seg.tracado);
    const vels = decodificarVelocidades(seg.velocidades);
    if (coords.length < 2) continue;
    pontos.push(...coords);
    velocidades.push(
      ...coords.map((_, i) => (vels.length === coords.length ? vels[i] : 0)),
    );
  }
  if (pontos.length < 2) return { polyline: "", velocidades: "" };
  return {
    polyline: codificarPolyline(pontos),
    velocidades: codificarVelocidades(velocidades),
  };
};

const fimDaJanela = (amostra: AmostraTrecho) => {
  const tempos = [...amostra.pontosA, ...amostra.pontosB].map((p) => p.t);
  return { de: Math.min(...tempos), ate: Math.max(...tempos) };
};

/**
 * Q8: `true` se a janela entre `pontosA` e `pontosB` contém alguma pausa
 * (mesmo só tocando). Amostra cortada não vale tempo nem ranking.
 */
export const trechoCortadoPorPausa = (
  amostra: AmostraTrecho,
  pausas: { inicio: number; fim: number | null }[],
): boolean => {
  if (pausas.length === 0) return false;
  if (amostra.pontosA.length === 0 || amostra.pontosB.length === 0) return false;
  const { de, ate } = fimDaJanela(amostra);
  return pausas.some((p) => p.inicio <= ate && (p.fim ?? Infinity) >= de);
};

export const gravacaoExpirou = (iniciadoEm: string | number, agora: number): boolean => {
  const inicio = typeof iniciadoEm === "number" ? iniciadoEm : Date.parse(iniciadoEm);
  return Number.isFinite(inicio) && agora - inicio > LIMITE_GRAVACAO_MS;
};

/** Para o `POST /telemetria` (§3.2): ISO, ordenadas, no máximo 200. */
export const pausasParaPost = (
  pausas: PausaLocal[],
  encerradoEmMs: number,
): PausaTelemetria[] =>
  fecharPausas(pausas, encerradoEmMs)
    .filter((p) => (p.fim ?? encerradoEmMs) > p.inicio)
    .sort((a, b) => a.inicio - b.inicio)
    .slice(0, MAX_PAUSAS)
    .map((p) => ({
      inicioEm: new Date(p.inicio).toISOString(),
      fimEm: new Date(Math.min(p.fim ?? encerradoEmMs, encerradoEmMs)).toISOString(),
      lat: p.lat,
      lng: p.lng,
    }));

/** Do formato salvo (ISO) para o de cálculo (ms). */
export const pausasDeIso = (
  pausas: PausaTelemetria[] | undefined,
): { inicio: number; fim: number }[] =>
  (pausas ?? []).map((p) => ({
    inicio: Date.parse(p.inicioEm),
    fim: Date.parse(p.fimEm),
  }));

/** "14h 10min" / "31min" — tempo pausado no card. */
export const formatarTempoPausado = (segundos: number): string => {
  const min = Math.floor(Math.max(0, segundos) / 60);
  const h = Math.floor(min / 60);
  return h > 0 ? `${h}h ${String(min % 60).padStart(2, "0")}min` : `${min}min`;
};

export const formatarQuantidadePausas = (quantidade: number): string =>
  quantidade === 1 ? "1 pausa" : `${quantidade} pausas`;

/** "14h 10min (3 pausas)" — Q14. */
export const formatarPausado = (segundos: number, quantidade: number): string =>
  `${formatarTempoPausado(segundos)} (${formatarQuantidadePausas(quantidade)})`;

/** "Pausado há 1h20" / "Pausado há 5min" — faixa da tela (Q15). */
export const formatarPausadoHa = (desdeMs: number, agora: number): string => {
  const min = Math.floor(Math.max(0, agora - desdeMs) / 60_000);
  if (min < 1) return "Pausado agora";
  if (min < 60) return `Pausado há ${min}min`;
  const h = Math.floor(min / 60);
  return `Pausado há ${h}h${String(min % 60).padStart(2, "0")}`;
};

/**
 * Q3/Q14: os segmentos em uma lista só para o mapa, com o índice das arestas
 * que ligam um segmento ao outro (não se desenham). Velocidades só quando
 * todos os segmentos trazem alinhadas.
 */
export const juntarSegmentosParaMapa = (
  segmentos: TracadoSegmento[],
): { trajeto: { lat: number; lng: number }[]; velocidades: number[]; cortes: number[] } => {
  const trajeto: { lat: number; lng: number }[] = [];
  const velocidades: number[] = [];
  const cortes: number[] = [];
  let alinhadas = true;
  for (const seg of segmentos) {
    const coords = decodificarPolyline(seg.tracado);
    if (coords.length === 0) continue;
    const vels = decodificarVelocidades(seg.velocidades);
    if (vels.length !== coords.length) alinhadas = false;
    if (trajeto.length > 0) cortes.push(trajeto.length - 1);
    trajeto.push(...coords);
    velocidades.push(...vels);
  }
  return { trajeto, velocidades: alinhadas ? velocidades : [], cortes };
};
