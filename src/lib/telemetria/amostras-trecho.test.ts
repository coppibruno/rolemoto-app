import { describe, expect, it } from "vitest";
import type { ConquistaCatalogo } from "@/types/conquista";
import type { PontoGps } from "./calcular-metricas";
import { montarAmostrasTrecho, MAX_PONTOS_BORDA } from "./amostras-trecho";

const METROS_POR_GRAU = (6371 * 1000 * Math.PI) / 180;
const lat0 = -28.4;
const lng = -49.5;
const t0 = Date.parse("2026-12-03T13:00:00.000Z");

const norte = (m: number) => lat0 + m / METROS_POR_GRAU;

/** A em 0 m, B a 3 km ao norte, raio 200 m. */
const trecho = (id = "t", extra: Partial<ConquistaCatalogo> = {}): ConquistaCatalogo => ({
  id,
  nome: id,
  tipo: "trecho",
  lat: norte(0),
  lng,
  latFim: norte(3000),
  lngFim: lng,
  raioMetros: 200,
  duracaoMaxSegundos: 7200,
  ...extra,
});

/** Anda de `deM` a `ateM` a 20 m por ponto, um ponto a cada 2 s. */
const andar = (deM: number, ateM: number, inicioMs = t0, accuracy: number | null = 5): PontoGps[] => {
  const passo = ateM >= deM ? 20 : -20;
  const n = Math.floor(Math.abs(ateM - deM) / 20) + 1;
  return Array.from({ length: n }, (_, i) => ({
    lat: norte(deM + i * passo),
    lng,
    t: inicioMs + i * 2000,
    speed: 10,
    accuracy,
  }));
};

describe("montarAmostrasTrecho", () => {
  it("A→B gera bordas de no máximo 20 pontos de cada lado", () => {
    const [amostra] = montarAmostrasTrecho(andar(-500, 3500), [trecho()]);
    expect(amostra.conquistaId).toBe("t");
    expect(amostra.pontosA.length).toBeGreaterThan(0);
    expect(amostra.pontosA.length).toBeLessThanOrEqual(MAX_PONTOS_BORDA);
    expect(amostra.pontosB.length).toBeLessThanOrEqual(MAX_PONTOS_BORDA);
    const saida = amostra.pontosA[amostra.pontosA.length - 1].t;
    expect(amostra.pontosB[0].t).toBeGreaterThan(saida);
  });

  it("B→A não gera amostra", () => {
    expect(montarAmostrasTrecho(andar(3500, -500), [trecho()])).toEqual([]);
  });

  it("com duas passagens, vai o par de menor tempo", () => {
    const lenta = andar(-500, 3500, t0);
    const volta = andar(3500, -500, t0 + 500_000);
    const rapida = andar(-500, 3500, t0 + 1_000_000).map((p, i) => ({ ...p, t: t0 + 1_000_000 + i * 1000 }));
    const [amostra] = montarAmostrasTrecho([...lenta, ...volta, ...rapida], [trecho()]);
    const tempo = amostra.pontosB[0].t - amostra.pontosA[amostra.pontosA.length - 1].t;
    expect(tempo).toBeLessThan(200_000);
  });

  it("acima da duração máxima não gera amostra", () => {
    expect(montarAmostrasTrecho(andar(-500, 3500), [trecho("t", { duracaoMaxSegundos: 60 })])).toEqual([]);
  });

  it("ponto com accuracy ruim não entra", () => {
    expect(montarAmostrasTrecho(andar(-500, 3500, t0, 150), [trecho()])).toEqual([]);
  });

  it("pino do catálogo e trecho sem B são ignorados", () => {
    const pino: ConquistaCatalogo = { id: "p", nome: "p", lat: norte(0), lng, raioMetros: 200 };
    const semB = trecho("x", { latFim: undefined });
    expect(montarAmostrasTrecho(andar(-500, 3500), [pino, semB])).toEqual([]);
  });

  it("no máximo 6 trechos, os de menor tempo", () => {
    const catalogo = Array.from({ length: 8 }, (_, i) => trecho(`t${i}`));
    expect(montarAmostrasTrecho(andar(-500, 3500), catalogo)).toHaveLength(6);
  });
});
