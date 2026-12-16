import type {AmostraTrecho} from "../types/conquista";
import type {PausaTelemetria, TracadoSegmento} from "../types/role-telemetria";

/**
 * SPEC 088 — pausas da gravação no servidor (espelho de
 * `src/lib/telemetria/pausa.ts`, só o que a API usa).
 */

export const MAX_PAUSAS = 200;
export const MAX_SEGMENTOS = MAX_PAUSAS + 1;
/** §3.2: `tempoSegundos + tempoPausadoSegundos ≈ encerradoEm − iniciadoEm`. */
export const TOLERANCIA_TEMPO_S = 120;
/** Soma dos textos de `tracados` (o doc do Firestore tem teto de 1 MiB). */
export const TRACADOS_TOTAL_MAX = 400_000;

const isNumeroFinito = (valor: unknown): valor is number =>
  typeof valor === "number" && Number.isFinite(valor);

/**
 * `pausas` do body. Ordenadas, sem sobreposição e dentro da gravação.
 * Ausente/null = sem pausas.
 */
export const parsePausas = (
  valor: unknown,
  iniciadoMs: number,
  encerradoMs: number,
): {ok: true; pausas: PausaTelemetria[]} | {ok: false; erro: string} => {
  if (valor === undefined || valor === null) return {ok: true, pausas: []};
  if (!Array.isArray(valor) || valor.length > MAX_PAUSAS) {
    return {ok: false, erro: "pausas inválidas"};
  }
  const pausas: PausaTelemetria[] = [];
  let fimAnterior = iniciadoMs;
  for (const item of valor) {
    if (!item || typeof item !== "object") return {ok: false, erro: "pausas inválidas"};
    const o = item as Record<string, unknown>;
    if (typeof o.inicioEm !== "string" || typeof o.fimEm !== "string") {
      return {ok: false, erro: "pausas inválidas"};
    }
    const inicio = Date.parse(o.inicioEm);
    const fim = Date.parse(o.fimEm);
    if (
      !Number.isFinite(inicio) || !Number.isFinite(fim) ||
      inicio < fimAnterior || fim < inicio || fim > encerradoMs
    ) {
      return {ok: false, erro: "pausas inválidas"};
    }
    if (
      !isNumeroFinito(o.lat) || Math.abs(o.lat) > 90 ||
      !isNumeroFinito(o.lng) || Math.abs(o.lng) > 180
    ) {
      return {ok: false, erro: "pausas inválidas"};
    }
    pausas.push({
      inicioEm: new Date(inicio).toISOString(),
      fimEm: new Date(fim).toISOString(),
      lat: o.lat,
      lng: o.lng,
    });
    fimAnterior = fim;
  }
  return {ok: true, pausas};
};

export const segundosPausados = (pausas: PausaTelemetria[]): number =>
  Math.floor(
    pausas.reduce((s, p) => s + (Date.parse(p.fimEm) - Date.parse(p.inicioEm)), 0) / 1000,
  );

/** `tracados` do body; cada texto validado por `validarTexto` (formato do `tracado`). */
export const parseTracados = (
  valor: unknown,
  validarTexto: (texto: unknown) => texto is string,
): {ok: true; tracados: TracadoSegmento[] | undefined} | {ok: false; erro: string} => {
  if (valor === undefined || valor === null) return {ok: true, tracados: undefined};
  if (!Array.isArray(valor) || valor.length > MAX_SEGMENTOS) {
    return {ok: false, erro: "tracados inválidos"};
  }
  const tracados: TracadoSegmento[] = [];
  for (const item of valor) {
    if (!item || typeof item !== "object") return {ok: false, erro: "tracados inválidos"};
    const o = item as Record<string, unknown>;
    const velocidades = o.velocidades ?? "";
    if (!validarTexto(o.tracado) || !validarTexto(velocidades)) {
      return {ok: false, erro: "tracados inválidos"};
    }
    tracados.push({tracado: o.tracado, velocidades});
  }
  const total = tracados.reduce((s, t) => s + t.tracado.length + t.velocidades.length, 0);
  if (total > TRACADOS_TOTAL_MAX) return {ok: false, erro: "tracados inválidos"};
  return {ok: true, tracados};
};

/**
 * Q8: a janela entre `pontosA` e `pontosB` contém (ou toca) alguma pausa.
 * Amostra cortada não vale tempo nem ranking.
 */
export const trechoCortadoPorPausa = (
  amostra: AmostraTrecho,
  pausas: PausaTelemetria[],
): boolean => {
  if (pausas.length === 0) return false;
  const tempos = [...amostra.pontosA, ...amostra.pontosB].map((p) => p.t);
  if (amostra.pontosA.length === 0 || amostra.pontosB.length === 0) return false;
  const de = Math.min(...tempos);
  const ate = Math.max(...tempos);
  return pausas.some((p) => Date.parse(p.inicioEm) <= ate && Date.parse(p.fimEm) >= de);
};
