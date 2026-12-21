import { describe, expect, it } from "vitest";
import { caixaDoPoster, minimapa } from "./gerar-imagem-share";
import type { Malha } from "./desbravado";

const m = (cod: string, minLng: number, minLat: number, maxLng: number, maxLat: number) =>
  [cod, "SC", minLng, minLat, maxLng, maxLat, [], cod] as Malha["m"][number];

const malha: Malha = {
  totais: {},
  m: [
    m("a", -57, -33, -56, -32), // canto sudoeste do Sul
    m("b", -48.6, -27.8, -48.4, -27.5), // Florianópolis (pequena)
    m("c", -49.0, -25.6, -48.8, -25.3), // PR
    m("d", -48.0, -22.5, -47.0, -22.0), // canto nordeste do Sul
  ],
};

describe("caixaDoPoster", () => {
  it("rodou pouco: aproxima, com extensão mínima para dar contexto", () => {
    const { caixa, aproximado } = caixaDoPoster(malha, new Set(["b"]));
    expect(aproximado).toBe(true);
    expect(caixa.maxLng - caixa.minLng).toBeGreaterThanOrEqual(1.59);
    expect(caixa.maxLat - caixa.minLat).toBeGreaterThanOrEqual(1.59);
    expect(caixa.minLng).toBeLessThan(-48.6);
    expect(caixa.maxLng).toBeGreaterThan(-48.4);
  });
  it("rodou muito (espalhado pelo Sul): mostra o Sul inteiro", () => {
    const r = caixaDoPoster(malha, new Set(["a", "d"]));
    expect(r.aproximado).toBe(false);
  });
  it("sem nada pintado: Sul inteiro", () => {
    expect(caixaDoPoster(malha, new Set()).aproximado).toBe(false);
  });
});

describe("minimapa", () => {
  const sp = ["sp", "SP", -47, -24, -46, -23, [], "sp"] as Malha["m"][number];
  const comSp: Malha = { totais: {}, m: [...malha.m, sp] };

  it("rodou só no Sul: não desenha os outros estados", () => {
    const r = minimapa(comSp, new Set(["b"]));
    expect(r.municipios.map((x) => x[0])).toEqual(["a", "b", "c", "d"]);
  });
  it("rodou também fora do Sul: minimapa do Brasil", () => {
    const r = minimapa(comSp, new Set(["b", "sp"]));
    expect(r.municipios).toHaveLength(5);
    expect(r.caixa.maxLng).toBe(-46);
  });
});
