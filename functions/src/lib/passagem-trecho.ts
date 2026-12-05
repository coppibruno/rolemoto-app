import {haversineKm, type PontoGps} from "./calcular-metricas-telemetria";
import {FOLGA_SESSAO_MS, MARGEM_TRACADO_M, tracadoPassaPelaArea} from "./passagem-conquista";
import {decodificarPolyline, type PontoLatLng} from "./tracado";
import type {AmostraTrecho} from "../types/conquista";

/** Mesmo teto de velocidade da telemetria. */
export const VELOCIDADE_MAX_PLAUSIVEL_KMH = 350;
export const TEMPO_MIN_TRECHO_S = 1;

export type TrechoConquista = {
  id: string;
  lat: number;
  lng: number;
  latFim: number;
  lngFim: number;
  raioMetros: number;
  duracaoMaxSegundos: number;
};

export type EntradaTrecho = {
  tracado: string;
  iniciadoEmMs: number;
  encerradoEmMs: number;
  trechos: TrechoConquista[];
  amostras: AmostraTrecho[];
};

export type PassagemTrecho = {
  conquistaId: string;
  tempoSegundos: number;
  velocidadeMediaKmh: number | null;
};

const umaCasa = (n: number): number => Math.round(n * 10) / 10;

const distanciaM = (a: PontoLatLng, b: PontoLatLng): number =>
  haversineKm(a.lat, a.lng, b.lat, b.lng) * 1000;

/**
 * Vértices onde o traçado passa mais perto do ponto: um por passagem (mínimos
 * locais da distância). Ida e volta pela mesma estrada dá dois candidatos.
 * Só os que ficam a até `limiteM` do ponto, ou o mais próximo de todos.
 */
const candidatosPerto = (
  vertices: PontoLatLng[],
  ponto: PontoLatLng,
  limiteM: number,
): number[] => {
  const d = vertices.map((v) => distanciaM(v, ponto));
  const menor = Math.min(...d);
  const teto = Math.max(limiteM, menor);
  const candidatos: number[] = [];
  for (let i = 0; i < d.length; i += 1) {
    const minimoLocal =
      (i === 0 || d[i] <= d[i - 1]) && (i === d.length - 1 || d[i] < d[i + 1]);
    if (minimoLocal && d[i] <= teto) candidatos.push(i);
  }
  return candidatos;
};

/**
 * Distância no traçado salvo da saída de A até a entrada em B: entre as
 * passagens do traçado perto de cada ponto, o par A antes de B de menor
 * caminho. O vértice mais próximo no traçado inteiro podia cair na ida de um
 * vai e volta e somar o retorno à média. `null` se não houver A antes de B.
 */
const velocidadeMediaNoTracado = (
  vertices: PontoLatLng[],
  saida: PontoLatLng,
  entrada: PontoLatLng,
  tempoSegundos: number,
  limiteM: number,
): number | null => {
  const acumuladoKm = [0];
  for (let i = 1; i < vertices.length; i += 1) {
    acumuladoKm.push(acumuladoKm[i - 1] + distanciaM(vertices[i - 1], vertices[i]) / 1000);
  }
  const candidatosA = candidatosPerto(vertices, saida, limiteM);
  const candidatosB = candidatosPerto(vertices, entrada, limiteM);
  let km = Infinity;
  for (const ia of candidatosA) {
    for (const ib of candidatosB) {
      if (ib > ia) km = Math.min(km, acumuladoKm[ib] - acumuladoKm[ia]);
    }
  }
  if (!Number.isFinite(km) || km <= 0) return null;
  return umaCasa(km / (tempoSegundos / 3600));
};

const avaliarUma = (
  trecho: TrechoConquista,
  amostra: AmostraTrecho,
  vertices: PontoLatLng[],
  inicioMs: number,
  fimMs: number,
): PassagemTrecho | null => {
  const a = {lat: trecho.lat, lng: trecho.lng};
  const b = {lat: trecho.latFim, lng: trecho.lngFim};
  const pinoA = {id: trecho.id, ...a, raioMetros: trecho.raioMetros};
  const pinoB = {id: trecho.id, ...b, raioMetros: trecho.raioMetros};
  if (!tracadoPassaPelaArea(vertices, pinoA) || !tracadoPassaPelaArea(vertices, pinoB)) {
    return null;
  }

  const naJanela = (p: PontoGps) => p.t >= inicioMs && p.t <= fimMs;
  const dentroA = amostra.pontosA.filter(
    (p) => naJanela(p) && distanciaM(a, p) <= trecho.raioMetros,
  );
  const dentroB = amostra.pontosB.filter(
    (p) => naJanela(p) && distanciaM(b, p) <= trecho.raioMetros,
  );
  if (dentroA.length === 0 || dentroB.length === 0) return null;

  const saida = dentroA.reduce((m, p) => (p.t > m.t ? p : m));
  const depois = dentroB.filter((p) => p.t > saida.t);
  if (depois.length === 0) return null;
  const entrada = depois.reduce((m, p) => (p.t < m.t ? p : m));

  const tempoSegundos = Math.round((entrada.t - saida.t) / 1000);
  if (tempoSegundos < TEMPO_MIN_TRECHO_S || tempoSegundos > trecho.duracaoMaxSegundos) {
    return null;
  }

  const minimaKm = Math.max(0, distanciaM(a, b) - 2 * trecho.raioMetros) / 1000;
  if (minimaKm / (tempoSegundos / 3600) > VELOCIDADE_MAX_PLAUSIVEL_KMH) return null;

  return {
    conquistaId: trecho.id,
    tempoSegundos,
    velocidadeMediaKmh: velocidadeMediaNoTracado(
      vertices,
      saida,
      entrada,
      tempoSegundos,
      trecho.raioMetros + MARGEM_TRACADO_M,
    ),
  };
};

/**
 * Regra do trecho A→B (SPEC 077 §4). Não lê recorde nem escreve banco.
 * A ordem A antes de B vem do `t` dos pontos; o traçado só confirma as áreas.
 */
export const avaliarTrechos = (entrada: EntradaTrecho): PassagemTrecho[] => {
  const vertices = decodificarPolyline(entrada.tracado);
  if (vertices.length < 2) return [];

  const trechos = new Map(entrada.trechos.map((t) => [t.id, t]));
  const inicioMs = entrada.iniciadoEmMs - FOLGA_SESSAO_MS;
  const fimMs = entrada.encerradoEmMs + FOLGA_SESSAO_MS;
  const melhores = new Map<string, PassagemTrecho>();

  for (const amostra of entrada.amostras) {
    const trecho = trechos.get(amostra.conquistaId);
    if (!trecho) continue;
    const passagem = avaliarUma(trecho, amostra, vertices, inicioMs, fimMs);
    if (!passagem) continue;
    const atual = melhores.get(trecho.id);
    if (!atual || passagem.tempoSegundos < atual.tempoSegundos) {
      melhores.set(trecho.id, passagem);
    }
  }
  return [...melhores.values()];
};
