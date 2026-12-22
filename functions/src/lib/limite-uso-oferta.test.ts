import {describe, expect, it} from "vitest";
import {lerLimiteUso, situacaoUso} from "./limite-uso-oferta";

// Terça, 22/12/2026, 15h em Brasília.
const agora = new Date("2026-12-22T15:00:00-03:00");
const um = (periodo: "dia" | "semana" | "mes" | "ano" | "total") => ({vezes: 1, periodo});

describe("lerLimiteUso", () => {
  it("separa ausente de sem limite", () => {
    expect(lerLimiteUso(undefined)).toEqual({ok: true, limite: undefined});
    expect(lerLimiteUso(null)).toEqual({ok: true, limite: null});
  });
  it("recusa vezes e período fora da regra", () => {
    for (const ruim of [{vezes: 0, periodo: "mes"}, {vezes: 1.5, periodo: "mes"}, {vezes: 100, periodo: "mes"}, {vezes: 1, periodo: "hora"}, "x"]) {
      expect(lerLimiteUso(ruim).ok).toBe(false);
    }
  });
});

describe("situacaoUso", () => {
  it("sem limite nunca esgota", () => {
    expect(situacaoUso(null, ["2026-12-22T12:00:00Z"], agora)).toEqual({restantes: null, esgotado: false, liberaEm: null});
  });
  it.each([
    ["dia", "2026-12-22T00:10:00-03:00", "2026-12-21T23:50:00-03:00", "2026-12-23T03:00:00.000Z"],
    ["semana", "2026-12-21T00:10:00-03:00", "2026-12-20T23:50:00-03:00", "2026-12-28T03:00:00.000Z"],
    ["mes", "2026-12-01T00:10:00-03:00", "2026-11-30T23:50:00-03:00", "2027-01-01T03:00:00.000Z"],
    ["ano", "2026-01-01T00:10:00-03:00", "2025-12-31T23:50:00-03:00", "2027-01-01T03:00:00.000Z"],
  ] as const)("1x por %s conta só a janela atual", (periodo, dentro, fora, libera) => {
    expect(situacaoUso(um(periodo), [dentro], agora)).toEqual({restantes: 0, esgotado: true, liberaEm: libera});
    expect(situacaoUso(um(periodo), [fora], agora).esgotado).toBe(false);
  });
  it("no total nunca zera", () => {
    expect(situacaoUso(um("total"), ["2020-01-01T00:00:00Z"], agora)).toEqual({restantes: 0, esgotado: true, liberaEm: null});
  });
  it("desconta quando há mais de uma vez", () => {
    expect(situacaoUso({vezes: 3, periodo: "mes"}, ["2026-12-05T12:00:00Z"], agora).restantes).toBe(2);
  });
});
