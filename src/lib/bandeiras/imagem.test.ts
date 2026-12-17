import { describe, expect, it } from "vitest";
import { formatarDesde, fraseBandeirasNovas, siglaDoSelo, urlBandeira } from "./imagem";

describe("urlBandeira", () => {
  it("país usa o SVG do flag-icons", () => {
    expect(urlBandeira("BR")).toBe("/bandeiras/paises/br.svg");
    expect(urlBandeira("UY")).toBe("/bandeiras/paises/uy.svg");
  });
  it("UF do Brasil usa a bandeira real", () => {
    expect(urlBandeira("BR-SC")).toBe("/bandeiras/br/sc.svg");
  });
  it("estado de outro país ainda não tem imagem (vira selo)", () => {
    expect(urlBandeira("AR-B")).toBeNull();
    expect(urlBandeira("UY-MO")).toBeNull();
  });
});

describe("siglaDoSelo", () => {
  it("usa a sigla da subdivisão", () => {
    expect(siglaDoSelo("UY-MO", "Montevidéu")).toBe("MO");
  });
  it("sem sigla curta, usa o nome", () => {
    expect(siglaDoSelo("KZ-ALA", "Almaty")).toBe("ALA");
    expect(siglaDoSelo("XX-ABCDE", "Lugar")).toBe("LUG");
  });
});

describe("formatarDesde", () => {
  it("mês curto e ano", () => {
    expect(formatarDesde("2026-03-10T12:00:00.000Z")).toBe("desde mar/2026");
  });
  it("data inválida vira vazio", () => {
    expect(formatarDesde("x")).toBe("");
  });
});

describe("fraseBandeirasNovas", () => {
  const sc = { tipo: "estado", codigo: "BR-SC", nome: "Santa Catarina", pais: "BR" } as const;
  const pr = { tipo: "estado", codigo: "BR-PR", nome: "Paraná", pais: "BR" } as const;
  const uy = { tipo: "pais", codigo: "UY", nome: "Uruguai", pais: "UY" } as const;
  it("uma", () => {
    expect(fraseBandeirasNovas([sc])).toBe("🎉 Nova bandeira: Santa Catarina!");
  });
  it("várias, país por último", () => {
    expect(fraseBandeirasNovas([uy, sc, pr])).toBe(
      "🎉 3 bandeiras novas: Santa Catarina, Paraná e Uruguai",
    );
  });
  it("nenhuma", () => {
    expect(fraseBandeirasNovas([])).toBe("");
  });
});
