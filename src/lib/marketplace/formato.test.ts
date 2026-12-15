import { describe, expect, it } from "vitest";
import { FILTROS_VAZIOS } from "@/types/marketplace";
import {
  centavosParaTexto,
  formatarPreco,
  precoParaCentavos,
  queryVitrine,
  siglaUf,
  totalFiltrosAtivos,
} from "./formato";

describe("preço", () => {
  it("formata em reais", () => {
    expect(formatarPreco(150000)).toBe("R$ 1.500");
    expect(formatarPreco(150050)).toBe("R$ 1.500,50");
  });

  it("lê o que a pessoa digita", () => {
    expect(precoParaCentavos("1.500")).toBe(150000);
    expect(precoParaCentavos("1500,50")).toBe(150050);
    expect(precoParaCentavos("R$ 22.000,00")).toBe(2200000);
    expect(precoParaCentavos("0")).toBeNull();
    expect(precoParaCentavos("")).toBeNull();
    expect(centavosParaTexto(150050)).toBe("1500,50");
    expect(centavosParaTexto(150000)).toBe("1500");
  });
});

describe("vitrine", () => {
  it("monta a query só com o que está preenchido", () => {
    const q = queryVitrine(
      { ...FILTROS_VAZIOS, q: "cg 160", categoria: "motos", precoMax: "20.000", kmMax: "30.000" },
      { lat: -26.30449, lng: -48.84622 },
      "30",
    );
    const p = new URLSearchParams(q);
    expect(p.get("q")).toBe("cg 160");
    expect(p.get("precoMax")).toBe("2000000");
    expect(p.get("kmMax")).toBe("30000");
    expect(p.get("raioKm")).toBe("100");
    expect(p.get("lat")).toBe("-26.3045");
    expect(p.get("cursor")).toBe("30");
    expect(p.has("ordem")).toBe(false);
  });

  it("conta os filtros ligados", () => {
    expect(totalFiltrosAtivos(FILTROS_VAZIOS)).toBe(0);
    expect(totalFiltrosAtivos({ ...FILTROS_VAZIOS, raioKm: "brasil", aceitaTroca: true })).toBe(2);
  });

  it("sigla da UF", () => {
    expect(siglaUf("BR-SC")).toBe("SC");
    expect(siglaUf(undefined, "São Paulo")).toBe("SP");
    expect(siglaUf(undefined, "Atlântida")).toBe("");
  });
});
