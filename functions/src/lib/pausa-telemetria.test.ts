import {describe, expect, it} from "vitest";
import {trechoCortadoPorPausa} from "./pausa-telemetria";

const T0 = Date.parse("2026-12-15T10:00:00.000Z");
const MIN = 60_000;
const p = (t: number) => ({lat: 0, lng: 0, t, speed: null, accuracy: 5, provider: null});
const amostra = {conquistaId: "t", pontosA: [p(T0)], pontosB: [p(T0 + 30 * MIN)]};
const pausa = (ini: number, fim: number) => ({
  inicioEm: new Date(ini).toISOString(),
  fimEm: new Date(fim).toISOString(),
  lat: 0,
  lng: 0,
});

describe("trechoCortadoPorPausa", () => {
  it("pausa entre A e B corta o trecho", () => {
    expect(trechoCortadoPorPausa(amostra, [pausa(T0 + 5 * MIN, T0 + 6 * MIN)])).toBe(true);
  });

  it("pausa antes ou depois não corta", () => {
    expect(trechoCortadoPorPausa(amostra, [pausa(T0 - 10 * MIN, T0 - 5 * MIN)])).toBe(false);
    expect(trechoCortadoPorPausa(amostra, [pausa(T0 + 40 * MIN, T0 + 50 * MIN)])).toBe(false);
    expect(trechoCortadoPorPausa(amostra, [])).toBe(false);
  });
});
