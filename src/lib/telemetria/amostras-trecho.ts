import type { AmostraTrecho, ConquistaCatalogo } from "@/types/conquista";
import type { PontoGps } from "./calcular-metricas";
import { paraBody, sequenciasDentro } from "./amostras-conquista";

/** Limites que a rota aceita (SPEC 077 §4.1). */
export const MAX_AMOSTRAS_TRECHO = 6;
export const MAX_PONTOS_BORDA = 20;
const ACCURACY_MAX_M = 100;
const DURACAO_PADRAO_S = 7_200;

type Candidata = { amostra: AmostraTrecho; tempoMs: number };

const ehTrechoCompleto = (
  c: ConquistaCatalogo,
): c is ConquistaCatalogo & { latFim: number; lngFim: number } =>
  c.tipo === "trecho" && Number.isFinite(c.latFim) && Number.isFinite(c.lngFim);

/**
 * Escolhe as bordas que vão no `POST /telemetria` para cada trecho A→B.
 * Não concede: o servidor refaz a conta. Por trecho, o par (saída de A,
 * entrada em B) de menor tempo dentro da duração máxima; no máximo 6 trechos,
 * os de menor tempo.
 */
export const montarAmostrasTrecho = (
  pontos: PontoGps[],
  catalogo: ConquistaCatalogo[],
): AmostraTrecho[] => {
  const validos = pontos
    .filter((p) => p.accuracy != null && p.accuracy <= ACCURACY_MAX_M)
    .sort((a, b) => a.t - b.t);
  const trechos = catalogo.filter(ehTrechoCompleto);
  if (validos.length < 2 || trechos.length === 0) return [];

  const candidatas: Candidata[] = [];
  for (const trecho of trechos) {
    const raioMetros = trecho.raioMetros;
    const emA = sequenciasDentro({ ...trecho, raioMetros }, validos);
    const emB = sequenciasDentro(
      { ...trecho, lat: trecho.latFim, lng: trecho.lngFim, raioMetros },
      validos,
    );
    const maxMs = (trecho.duracaoMaxSegundos ?? DURACAO_PADRAO_S) * 1000;
    let melhor: Candidata | null = null;
    for (const seqB of emB) {
      const inicioB = seqB[0].t;
      // A última passagem por A que terminou antes de entrar em B.
      let seqA: PontoGps[] | null = null;
      for (const s of emA) {
        if (s[s.length - 1].t < inicioB) seqA = s;
      }
      if (!seqA) continue;
      const tempoMs = inicioB - seqA[seqA.length - 1].t;
      if (tempoMs < 1000 || tempoMs > maxMs) continue;
      if (melhor && melhor.tempoMs <= tempoMs) continue;
      melhor = {
        tempoMs,
        amostra: {
          conquistaId: trecho.id,
          pontosA: seqA.slice(-MAX_PONTOS_BORDA).map(paraBody),
          pontosB: seqB.slice(0, MAX_PONTOS_BORDA).map(paraBody),
        },
      };
    }
    if (melhor) candidatas.push(melhor);
  }

  return candidatas
    .sort((a, b) => a.tempoMs - b.tempoMs)
    .slice(0, MAX_AMOSTRAS_TRECHO)
    .map((c) => c.amostra);
};
