import {describe, expect, it} from "vitest";
import {
  calcularBandeiras,
  carregarMalhaMundo,
  diferencaBandeiras,
  kmPorEstadoDoTracado,
  regioesNoExterior,
  type Bandeira,
} from "./bandeiras";
import {haversineKm} from "./geo";

const FLORIANOPOLIS = {lat: -27.5954, lng: -48.548};
const TIJUCAS = {lat: -27.24, lng: -48.63};
const CURITIBA = {lat: -25.4284, lng: -49.2733};
const MONTEVIDEU = {lat: -34.9011, lng: -56.1645};
const MONTEVIDEU_2 = {lat: -34.85, lng: -56.05};
const BUENOS_AIRES = {lat: -34.6037, lng: -58.3816};
const BUENOS_AIRES_2 = {lat: -34.65, lng: -58.5};
const MALVINAS = {lat: -51.7, lng: -57.85};
const MALVINAS_2 = {lat: -51.75, lng: -58.0};
const MAR = {lat: -27.6, lng: -47.0};
const MAR_2 = {lat: -27.9, lng: -46.5};

const em = (n: number) => `2026-0${n}-10T10:00:00.000Z`;

describe("malha mundial", () => {
  it("carrega com nomes pt-BR e grade", () => {
    const m = carregarMalhaMundo();
    expect(m.estados.length).toBeGreaterThan(4000);
    expect(m.nomes["BR-SC"]).toBe("Santa Catarina");
    expect(m.nomes.UY).toBe("Uruguai");
    expect(Object.keys(m.grade).length).toBeGreaterThan(1000);
  });
});

describe("kmPorEstadoDoTracado", () => {
  it("Tijucas → Curitiba passa por SC e PR com km próximos do real", () => {
    // Saindo de Florianópolis os primeiros km são a baía (água não conta): parte de um ponto em terra.
    const km = kmPorEstadoDoTracado([[TIJUCAS, CURITIBA]]);
    const total = haversineKm(TIJUCAS.lat, TIJUCAS.lng, CURITIBA.lat, CURITIBA.lng);
    expect(km.get("BR-SC")).toBeGreaterThan(50);
    expect(km.get("BR-PR")).toBeGreaterThan(50);
    const soma = (km.get("BR-SC") ?? 0) + (km.get("BR-PR") ?? 0);
    expect(Math.abs(soma - total) / total).toBeLessThan(0.05);
  });

  it("ignora o mar", () => {
    expect(kmPorEstadoDoTracado([[MAR, MAR_2]]).size).toBe(0);
  });

  it("segmentos de um rolê pausado não são ligados", () => {
    const junto = kmPorEstadoDoTracado([[FLORIANOPOLIS, CURITIBA, MAR]]);
    const separado = kmPorEstadoDoTracado([[FLORIANOPOLIS, CURITIBA], [MAR, MAR_2]]);
    const totalJunto = [...junto.values()].reduce((a, b) => a + b, 0);
    const totalSeparado = [...separado.values()].reduce((a, b) => a + b, 0);
    expect(totalSeparado).toBeLessThan(totalJunto);
  });
});

describe("calcularBandeiras", () => {
  it("rolê Floripa → Curitiba dá BR-SC, BR-PR e BR", () => {
    const r = calcularBandeiras([{segmentos: [[FLORIANOPOLIS, CURITIBA]], iniciadoEm: em(3)}]);
    expect(r.estados.map((b) => b.codigo).sort()).toEqual(["BR-PR", "BR-SC"]);
    expect(r.paises.map((b) => b.codigo)).toEqual(["BR"]);
    expect(r.paises[0].km).toBeCloseTo(
      r.estados.reduce((a, b) => a + b.km, 0),
      0,
    );
  });

  it("300 m em outro estado não dá bandeira; dois rolês de 600 m somam", () => {
    // ~300 m dentro do PR, depois de sair de SC.
    const divisa = {lat: -26.2, lng: -49.0};
    const km = kmPorEstadoDoTracado([[FLORIANOPOLIS, divisa]]);
    const rolePouco = {segmentos: [[{lat: -25.43, lng: -49.27}, {lat: -25.4327, lng: -49.27}]], iniciadoEm: em(1)};
    expect(km.size).toBeGreaterThan(0);
    expect(calcularBandeiras([rolePouco]).estados).toEqual([]);
    const role600 = {
      segmentos: [[{lat: -25.43, lng: -49.27}, {lat: -25.4354, lng: -49.27}]],
      iniciadoEm: em(2),
    };
    expect(calcularBandeiras([role600]).estados).toEqual([]);
    const dois = calcularBandeiras([role600, {...role600, iniciadoEm: em(4)}]);
    expect(dois.estados.map((b) => b.codigo)).toEqual(["BR-PR"]);
    expect(dois.estados[0].primeiraVezEm).toBe(em(2));
  });

  it("Montevidéu dá UY-MO e UY; Buenos Aires dá AR e a província", () => {
    const uy = calcularBandeiras([{segmentos: [[MONTEVIDEU, MONTEVIDEU_2]], iniciadoEm: em(1)}]);
    expect(uy.estados.map((b) => b.codigo)).toContain("UY-MO");
    expect(uy.paises.map((b) => b.codigo)).toEqual(["UY"]);
    const ar = calcularBandeiras([{segmentos: [[BUENOS_AIRES, BUENOS_AIRES_2]], iniciadoEm: em(1)}]);
    expect(ar.paises.map((b) => b.codigo)).toEqual(["AR"]);
    expect(ar.estados.some((b) => b.codigo === "AR-C" || b.codigo === "AR-B")).toBe(true);
  });

  it("Malvinas contam como Argentina (POV Brasil)", () => {
    const r = calcularBandeiras([{segmentos: [[MALVINAS, MALVINAS_2]], iniciadoEm: em(1)}]);
    expect(r.paises.map((b) => b.codigo)).toEqual(["AR"]);
  });

  it("primeiraVezEm é o rolê mais antigo e a lista sai por data", () => {
    const r = calcularBandeiras([
      {segmentos: [[MONTEVIDEU, MONTEVIDEU_2]], iniciadoEm: em(5)},
      {segmentos: [[FLORIANOPOLIS, CURITIBA]], iniciadoEm: em(2)},
      {segmentos: [[FLORIANOPOLIS, CURITIBA]], iniciadoEm: em(1)},
    ]);
    expect(r.paises.map((b) => [b.codigo, b.primeiraVezEm])).toEqual([
      ["BR", em(1)],
      ["UY", em(5)],
    ]);
  });

  it("determinístico", () => {
    const roles = [{segmentos: [[FLORIANOPOLIS, CURITIBA]], iniciadoEm: em(1)}];
    expect(calcularBandeiras(roles)).toEqual(calcularBandeiras(roles));
  });

  it("50 rolês de ~300 km calculam em menos de 3 s", () => {
    const roles = Array.from({length: 50}, (_, i) => ({
      segmentos: [[FLORIANOPOLIS, {lat: CURITIBA.lat, lng: CURITIBA.lng - i * 0.0001}]],
      iniciadoEm: em(1),
    }));
    const t0 = Date.now();
    calcularBandeiras(roles);
    expect(Date.now() - t0).toBeLessThan(3000);
  });
});

describe("diferencaBandeiras", () => {
  const b = (codigo: string): Bandeira => ({codigo, km: 5, primeiraVezEm: em(1)});
  it("sem doc anterior tudo é novo, estados antes do país", () => {
    const novas = diferencaBandeiras(null, {estados: [b("BR-SC")], paises: [b("BR")]});
    expect(novas).toEqual([
      {tipo: "estado", codigo: "BR-SC", nome: "Santa Catarina", pais: "BR"},
      {tipo: "pais", codigo: "BR", nome: "Brasil", pais: "BR"},
    ]);
  });
  it("mesmo estado de novo não é novo", () => {
    const antes = {estados: [b("BR-SC")], paises: [b("BR")]};
    expect(diferencaBandeiras(antes, antes)).toEqual([]);
  });
  it("estado novo num país conhecido traz só o estado", () => {
    const novas = diferencaBandeiras(
      {estados: [b("BR-SC")], paises: [b("BR")]},
      {estados: [b("BR-SC"), b("BR-PR")], paises: [b("BR")]},
    );
    expect(novas.map((n) => n.codigo)).toEqual(["BR-PR"]);
  });
});

describe("regioesNoExterior", () => {
  const b = (codigo: string) => ({codigo});

  it("traz o contorno das províncias de fora e deixa o Brasil de fora", () => {
    const r = regioesNoExterior({
      estados: [b("BR-PR"), b("AR-N"), b("PY-10")],
      paises: [b("BR"), b("AR"), b("PY")],
    });
    expect(r.map((x) => [x.codigo, x.nome, x.pais]).sort()).toEqual([
      ["AR-N", "Misiones", "Argentina"],
      ["PY-10", "Alto Paraná", "Paraguai"],
    ]);
    expect(r.every((x) => x.contornos.length > 0 && x.contornos[0].length >= 6)).toBe(true);
  });

  it("só Brasil = lista vazia", () => {
    expect(regioesNoExterior({estados: [b("BR-SC")], paises: [b("BR")]})).toEqual([]);
  });
});
