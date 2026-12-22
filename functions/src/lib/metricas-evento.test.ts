import {describe, expect, it} from "vitest";
import {
  chaveControleMetrica,
  convitesAceitos,
  ehTipoMetricaEvento,
  inscritosPorDia,
  montarPainelEvento,
} from "./metricas-evento";

const base = {
  evento: {id: "e1", titulo: "Moto Fest", dataHoraAbertura: "2026-12-20T17:00:00.000Z"},
  inscritosPorDia: [{ymd: "2026-12-18", total: 2}, {ymd: "2026-12-19", total: 1}],
  totalInscritos: 3,
  pendentes: 0,
  convites: {enviados: 5, aceitos: 2},
  avaliacoes: {nota: 0, total: 0},
  albuns: 0,
  dias: [
    {ymd: "2026-12-18", contagens: {visualizacao: 10, link: 3, ingresso: 1}},
    {ymd: "2026-12-19", contagens: {visualizacao: 30, compartilhou: 2}},
  ],
};

describe("painel do organizador (SPEC 091 AP13)", () => {
  it("sem painel completo a API não manda os números travados", () => {
    const painel = montarPainelEvento({...base, completo: false});
    expect(painel.completo).toBeNull();
    expect(painel.bloqueado).toEqual(["grafico_funil", "origem"]);
    expect(painel.visualizacoes.total).toBe(40);
    expect(JSON.stringify(painel)).not.toContain("compartilhou");
  });

  it("com painel completo traz gráfico, funil e origem", () => {
    const painel = montarPainelEvento({...base, completo: true});
    expect(painel.bloqueado).toEqual([]);
    expect(painel.completo?.funil).toEqual({visualizacoes: 40, inscritos: 3, taxaPercentual: 7.5});
    expect(painel.completo?.origem).toEqual({link: 3, ingresso: 1, compartilhou: 2});
    expect(painel.completo?.porDia).toHaveLength(2);
  });

  it("taxa vazia sem visualização; convite aceito é quem virou inscrito", () => {
    const painel = montarPainelEvento({...base, dias: [], completo: true});
    expect(painel.completo?.funil.taxaPercentual).toBeNull();
    expect(convitesAceitos(["a", "b", "c"], ["b", "x"])).toBe(1);
  });

  it("tipos e chave de controle", () => {
    expect(ehTipoMetricaEvento("ingresso")).toBe(true);
    expect(ehTipoMetricaEvento("curtiu")).toBe(false);
    expect(chaveControleMetrica("u", "visualizacao", "e", "2026-12-18"))
      .toBe("u_visualizacao_e_2026-12-18");
    expect(inscritosPorDia(["2026-12-18T10:00:00Z", "2026-12-18T11:00:00Z"]))
      .toEqual([{ymd: "2026-12-18", total: 2}]);
  });
});
