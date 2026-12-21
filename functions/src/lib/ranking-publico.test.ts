import {describe, expect, it} from "vitest";
import {apareceNoRanking, bandeirasDaLinha} from "./ranking-publico";
import {contadoresDoRanking} from "./desbravado-servico";
import type {DesbravadoCompleto} from "./bandeiras";

const doc = (municipios: string[], paises: string[]): DesbravadoCompleto => ({
  municipios,
  porEstado: {},
  kmTotal: 10,
  totalTracados: 1,
  estados: [],
  paises: paises.map((codigo) => ({codigo, km: 1, primeiraVezEm: ""})),
});

const data = (iso: string) => ({toDate: () => new Date(iso)});

describe("apareceNoRanking", () => {
  it("ausente = ligado; só false desliga; sem usuário não aparece", () => {
    expect(apareceNoRanking({})).toBe(true);
    expect(apareceNoRanking({aparecerNosRankings: true})).toBe(true);
    expect(apareceNoRanking({aparecerNosRankings: false})).toBe(false);
    expect(apareceNoRanking(undefined)).toBe(false);
  });
});

describe("contadoresDoRanking", () => {
  const agora = new Date("2026-12-21T12:00:00Z");

  it("primeiro cálculo grava os totais e a data de agora", () => {
    const c = contadoresDoRanking(doc(["1", "2"], ["BR"]), {}, agora);
    expect(c).toEqual({
      totalMunicipios: 2,
      totalMunicipiosEm: agora,
      totalPaises: 1,
      totalPaisesEm: agora,
    });
  });

  it("total igual mantém a data de quando chegou; total novo recebe a de agora", () => {
    const antes = {
      totalMunicipios: 2,
      totalMunicipiosEm: data("2026-01-05T00:00:00Z"),
      totalPaises: 1,
      totalPaisesEm: data("2026-01-06T00:00:00Z"),
    };
    const c = contadoresDoRanking(doc(["1", "2"], ["BR", "AR"]), antes, agora);
    expect(c.totalMunicipiosEm.toISOString()).toBe("2026-01-05T00:00:00.000Z");
    expect(c.totalPaises).toBe(2);
    expect(c.totalPaisesEm).toBe(agora);
  });
});

describe("bandeirasDaLinha", () => {
  const dados = {
    municipios: ["4205407"],
    estados: [{codigo: "BR-SC", km: 5, primeiraVezEm: ""}],
    paises: [{codigo: "BR", km: 5, primeiraVezEm: ""}, {codigo: "AR", km: 2, primeiraVezEm: ""}],
  };
  it("km não mostra bandeira; países e cidades mostram país e estado", () => {
    expect(bandeirasDaLinha("km", dados)).toEqual([]);
    expect(bandeirasDaLinha("paises", dados).map((b) => b.codigo)).toEqual(["BR", "AR"]);
    expect(bandeirasDaLinha("cidades", dados).map((b) => b.codigo)).toEqual(["BR-SC"]);
  });
  it("traz a data da primeira vez", () => {
    const comData = {...dados, estados: [{codigo: "BR-SC", km: 5, primeiraVezEm: "2026-10-09T15:46:31.954Z"}]};
    expect(bandeirasDaLinha("cidades", comData)[0].primeiraVezEm).toBe("2026-10-09T15:46:31.954Z");
  });
  it("traz o nome da bandeira", () => {
    expect(bandeirasDaLinha("paises", dados)[0].nome.length).toBeGreaterThan(0);
  });
});
