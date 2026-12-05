import {describe, expect, it} from "vitest";
import type {PontoGps} from "./calcular-metricas-telemetria";
import {avaliarTrechos, type TrechoConquista} from "./passagem-trecho";
import {codificarPolyline} from "./tracado";

const METROS_POR_GRAU = (6371 * 1000 * Math.PI) / 180;
const t0 = Date.parse("2026-12-03T13:00:00.000Z");
const lat0 = -28.4;
const lng = -49.55;

const norte = (metros: number): number => lat0 + metros / METROS_POR_GRAU;

/** A em 0 m e B 5 km ao norte, raio 300 m. */
const trecho: TrechoConquista = {
  id: "subida",
  lat: norte(0),
  lng,
  latFim: norte(5000),
  lngFim: lng,
  raioMetros: 300,
  duracaoMaxSegundos: 7200,
};

const tracadoAB = codificarPolyline([
  {lat: norte(-1000), lng},
  {lat: norte(2500), lng},
  {lat: norte(6000), lng},
]);

const ponto = (metros: number, tMs: number): PontoGps => ({
  lat: norte(metros),
  lng,
  t: tMs,
  speed: 15,
  accuracy: 5,
});

/** Borda de A: pontos dentro de A até `saidaMs`; borda de B a partir de `entradaMs`. */
const amostra = (saidaMs: number, entradaMs: number) => ({
  conquistaId: trecho.id,
  pontosA: [ponto(-100, saidaMs - 4000), ponto(100, saidaMs - 2000), ponto(250, saidaMs)],
  pontosB: [ponto(4750, entradaMs), ponto(4900, entradaMs + 2000)],
});

const avaliar = (
  amostras: ReturnType<typeof amostra>[],
  opcoes: {tracado?: string; trechoAlt?: TrechoConquista} = {},
) =>
  avaliarTrechos({
    tracado: opcoes.tracado ?? tracadoAB,
    iniciadoEmMs: t0 - 60_000,
    encerradoEmMs: t0 + 3 * 3_600_000,
    trechos: [opcoes.trechoAlt ?? trecho],
    amostras,
  });

describe("avaliarTrechos", () => {
  it("mede da saída de A até a entrada em B, em segundos", () => {
    const [passagem] = avaliar([amostra(t0, t0 + 272_000)]);
    expect(passagem.conquistaId).toBe(trecho.id);
    expect(passagem.tempoSegundos).toBe(272);
    expect(passagem.velocidadeMediaKmh).toBeGreaterThan(0);
  });

  it("B antes de A (sentido B→A) não concede", () => {
    expect(avaliar([amostra(t0 + 300_000, t0)])).toEqual([]);
  });

  it("duas passagens: fica a de menor tempo", () => {
    const lenta = amostra(t0, t0 + 400_000);
    const rapida = amostra(t0 + 1_000_000, t0 + 1_250_000);
    const [passagem] = avaliar([lenta, rapida]);
    expect(passagem.tempoSegundos).toBe(250);
  });

  it("acima da duração máxima não concede", () => {
    const curto = {...trecho, duracaoMaxSegundos: 120};
    expect(avaliar([amostra(t0, t0 + 300_000)], {trechoAlt: curto})).toEqual([]);
  });

  it("velocidade mínima implícita acima de 350 km/h não concede", () => {
    // 4,4 km mínimos em 20 s = 792 km/h
    expect(avaliar([amostra(t0, t0 + 20_000)])).toEqual([]);
  });

  it("traçado que não passa por B não concede", () => {
    const soA = codificarPolyline([
      {lat: norte(-1000), lng},
      {lat: norte(2000), lng},
    ]);
    expect(avaliar([amostra(t0, t0 + 272_000)], {tracado: soA})).toEqual([]);
  });

  it("buraco longo de GPS entre A e B ainda concede", () => {
    // Uma hora sem ponto nenhum entre a borda de A e a de B.
    const [passagem] = avaliar([amostra(t0, t0 + 3_600_000)]);
    expect(passagem.tempoSegundos).toBe(3600);
  });

  it("pontos fora da janela da sessão são ignorados", () => {
    // A janela começa em iniciadoEm − 2 min = t0 − 3 min; A aos −10 min fica fora.
    const antes = amostra(t0 - 10 * 60_000, t0 + 100_000);
    expect(avaliar([antes])).toEqual([]);
  });

  it("ponto fora do raio de A não conta como saída", () => {
    const longe = {
      conquistaId: trecho.id,
      pontosA: [ponto(400, t0)],
      pontosB: [ponto(4900, t0 + 300_000)],
    };
    expect(avaliar([longe])).toEqual([]);
  });

  it("traçado em ordem inversa: média null e ainda concede", () => {
    const invertido = codificarPolyline([
      {lat: norte(6000), lng},
      {lat: norte(2500), lng},
      {lat: norte(-1000), lng},
    ]);
    const [passagem] = avaliar([amostra(t0, t0 + 272_000)], {tracado: invertido});
    expect(passagem.tempoSegundos).toBe(272);
    expect(passagem.velocidadeMediaKmh).toBeNull();
  });

  it("vai e volta pela mesma estrada: média só da subida A→B", () => {
    // Sai de B, desce até 1 km depois de A, retorna e sobe até B. A descida
    // fica exatamente sobre os pontos; a subida, 5 m a leste: o vértice mais
    // próximo da saída de A no traçado inteiro é o da descida.
    const lngSubida = lng + 5 / (METROS_POR_GRAU * Math.cos((lat0 * Math.PI) / 180));
    const descida = [];
    for (let m = 6000; m >= -1000; m -= 250) descida.push({lat: norte(m), lng});
    const subida = [];
    for (let m = -750; m <= 6000; m += 250) subida.push({lat: norte(m), lng: lngSubida});
    const vaiEVolta = codificarPolyline([...descida, ...subida]);

    const [passagem] = avaliar([amostra(t0, t0 + 272_000)], {tracado: vaiEVolta});
    expect(passagem.tempoSegundos).toBe(272);
    // 250 m (saída de A) → 4750 m (entrada em B) = 4,5 km em 272 s ≈ 59,6 km/h.
    // Pela descida seriam +2,5 km (≈ 92 km/h).
    expect(passagem.velocidadeMediaKmh).toBeCloseTo(59.6, 0);
  });

  it("amostra de outro id é ignorada", () => {
    expect(avaliar([{...amostra(t0, t0 + 272_000), conquistaId: "outro"}])).toEqual([]);
  });
});
