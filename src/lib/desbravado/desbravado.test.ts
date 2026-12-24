import { describe, expect, it } from "vitest";
import { cortarPontas, distanciaM, percentualEstado, textoPercentualEstado, textoPlacar, ufsDoPlacar } from "./desbravado";

// ~111 m por 0,001° de latitude
const linhaReta = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ lat: -27 - i * 0.001, lng: -48 }));

describe("cortarPontas", () => {
  it("tira ~500 m de cada ponta", () => {
    const pontos = linhaReta(101); // ~11 km
    const cortado = cortarPontas(pontos, 500);
    expect(cortado.length).toBeLessThan(pontos.length);
    expect(distanciaM(pontos[0], cortado[0])).toBeGreaterThanOrEqual(500);
    expect(distanciaM(pontos[100], cortado[cortado.length - 1])).toBeGreaterThanOrEqual(500);
  });
  it("traçado curto some por inteiro, sem vazar a casa da pessoa", () => {
    expect(cortarPontas(linhaReta(8), 500)).toEqual([]);
    expect(cortarPontas([], 500)).toEqual([]);
  });
});

describe("placar", () => {
  it("formata cidades, km e estados", () => {
    expect(
      textoPlacar({
        municipios: new Array(37).fill("x"),
        porEstado: { SC: 30, PR: 5, RS: 2 },
        kmTotal: 4820,
        totalTracados: 9,
        totaisEstado: {},
      }),
    ).toBe("37 cidades · 4.820 km · 3 estados");
    expect(
      textoPlacar({ municipios: ["a"], porEstado: { SC: 1 }, kmTotal: 3.2, totalTracados: 1, totaisEstado: {} }),
    ).toBe("1 cidade · 3 km · 1 estado");
  });
  it("percentual do estado", () => {
    expect(percentualEstado({ SC: 59 }, { SC: 295 }, "SC")).toBe(20);
    expect(percentualEstado({}, { SC: 295 }, "PR")).toBe(0);
    expect(textoPercentualEstado({ SP: 3 }, { SP: 645 }, "SP")).toBe("<1%");
    expect(textoPercentualEstado({}, { SP: 645 }, "SP")).toBe("0%");
    expect(textoPercentualEstado({ SC: 59 }, { SC: 295 }, "SC")).toBe("20%");
  });
});

describe("ufsDoPlacar", () => {
  it("sem nada rodado mostra o Sul", () => {
    expect(ufsDoPlacar({})).toEqual(["SC", "PR", "RS"]);
  });
  it("mostra os 3 estados mais rodados, e completa com o Sul", () => {
    expect(ufsDoPlacar({ SP: 40, MG: 10, SC: 5, RJ: 1 })).toEqual(["SP", "MG", "SC"]);
    expect(ufsDoPlacar({ SP: 40 })).toEqual(["SP", "SC", "PR"]);
  });
});
