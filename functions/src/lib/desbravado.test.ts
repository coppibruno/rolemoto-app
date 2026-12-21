import {describe, expect, it} from "vitest";
import {
  adensar,
  calcularDesbravado,
  carregarMalha,
  municipiosDoTracado,
  simplificarTracado,
} from "./desbravado";
import {codificarPolyline} from "./tracado";

const FLORIANOPOLIS = {lat: -27.5954, lng: -48.548};
const SAO_JOSE = {lat: -27.6136, lng: -48.6366};
const CURITIBA = {lat: -25.4284, lng: -49.2733};
const MAR = {lat: -27.6, lng: -47.0};

describe("malha IBGE", () => {
  it("tem os municípios do Brasil inteiro (27 UFs)", () => {
    const malha = carregarMalha();
    expect(Object.keys(malha.totais)).toHaveLength(27);
    expect(malha.m.length).toBeGreaterThan(5500);
    expect(malha.totais).toMatchObject({PR: 399, SC: 295, RS: 497, SP: 645});
  });
  it("acha uma cidade fora do Sul", () => {
    const achados = municipiosDoTracado([{lat: -23.55, lng: -46.63}]);
    expect([...achados]).toEqual(["3550308"]);
  });
});

describe("municipiosDoTracado", () => {
  it("acha a cidade onde o ponto está e ignora o mar", () => {
    const achados = municipiosDoTracado([FLORIPA_PONTO(), MAR]);
    expect([...achados]).toEqual(["4205407"]);
  });
  it("traçado que cruza 2 cidades conta as 2", () => {
    const achados = municipiosDoTracado([FLORIANOPOLIS, SAO_JOSE]);
    expect(achados.has("4205407")).toBe(true);
    expect(achados.has("4216602")).toBe(true);
  });
  it("vértices esparsos não pulam as cidades do meio", () => {
    const meio = municipiosDoTracado([FLORIANOPOLIS, CURITIBA]);
    // Florianópolis e Curitiba ficam a ~250 km: o caminho em linha reta passa por outras cidades.
    expect(meio.size).toBeGreaterThan(5);
    expect(adensar([FLORIANOPOLIS, CURITIBA]).length).toBeGreaterThan(100);
  });
});

function FLORIPA_PONTO() {
  return FLORIANOPOLIS;
}

describe("calcularDesbravado", () => {
  const rolePequeno = {tracado: codificarPolyline([FLORIANOPOLIS, SAO_JOSE]), distanciaKm: 12.5};
  const roleGrande = {tracado: codificarPolyline([FLORIANOPOLIS, CURITIBA]), distanciaKm: 300};

  it("soma cidades, km e traçados por estado", () => {
    const r = calcularDesbravado([rolePequeno]);
    expect(r.municipios).toEqual(["4205407", "4216602"]);
    expect(r.porEstado).toEqual({SC: 2});
    expect(r.kmTotal).toBe(12.5);
    expect(r.totalTracados).toBe(1);
  });
  it("mesmo resultado se rodar duas vezes e sem duplicar cidade repetida", () => {
    const a = calcularDesbravado([rolePequeno, rolePequeno]);
    const b = calcularDesbravado([rolePequeno, rolePequeno]);
    expect(a).toEqual(b);
    expect(a.municipios).toHaveLength(2);
    expect(a.kmTotal).toBe(25);
  });
  it("apagar um traçado devolve o placar ao valor anterior", () => {
    const antes = calcularDesbravado([rolePequeno]);
    const com = calcularDesbravado([rolePequeno, roleGrande]);
    const depois = calcularDesbravado([rolePequeno]);
    expect(com.municipios.length).toBeGreaterThan(antes.municipios.length);
    expect(com.porEstado.PR).toBeGreaterThan(0);
    expect(depois).toEqual(antes);
  });
  it("traçado vazio ou antigo sem polyline não conta", () => {
    expect(calcularDesbravado([{tracado: ""}, {}])).toMatchObject({totalTracados: 0, municipios: []});
  });
});

describe("simplificarTracado", () => {
  it("limita os vértices e guarda a ponta inicial e final", () => {
    const pontos = Array.from({length: 1000}, (_, i) => ({lat: -27 - i / 1000, lng: -48}));
    const s = simplificarTracado(pontos, 300);
    expect(s).toHaveLength(300);
    expect(s[0]).toEqual(pontos[0]);
    expect(s[299]).toEqual(pontos[999]);
    expect(simplificarTracado(pontos.slice(0, 10), 300)).toHaveLength(10);
  });
});
