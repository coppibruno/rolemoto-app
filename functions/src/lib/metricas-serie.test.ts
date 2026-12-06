import {describe, expect, it} from "vitest";
import {diasEntre, montarSerie, periodoMetricasDe} from "./metricas-serie";

describe("metricas-serie", () => {
  it("aceita só 7, 30 ou 90 dias", () => {
    expect(periodoMetricasDe("7")).toBe(7);
    expect(periodoMetricasDe("90")).toBe(90);
    expect(periodoMetricasDe("15")).toBe(30);
    expect(periodoMetricasDe(undefined)).toBe(30);
  });

  it("lista os dias inclusive, virando o mês", () => {
    expect(diasEntre("2026-11-29", "2026-12-02")).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ]);
  });

  it("conta por dia, ignora fora da janela e acumula usuários", () => {
    const serie = montarSerie(
      ["2026-12-01", "2026-12-02"],
      {
        novosUsuarios: ["2026-12-01", "2026-12-01", "2026-12-02", "2026-11-30"],
        ativos: ["2026-12-02"],
        roles: [],
        gravacoes: ["2026-12-01"],
        posts: [],
        participacoes: [],
      },
      10,
    );
    expect(serie.map((d) => [d.novosUsuarios, d.totalUsuarios, d.ativos, d.gravacoes]))
      .toEqual([[2, 12, 0, 1], [1, 13, 1, 0]]);
  });
});
