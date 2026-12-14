import { describe, expect, it } from "vitest";
import { escolherTipo, filtrosDaUrl } from "./useFiltrosMapa";
import { JANELA_PADRAO_MAPA_DIAS, RAIO_PADRAO_MAPA_KM, TIPO_PADRAO_MAPA } from "@/lib/mapa/tipos";

describe("padrões do Mapa", () => {
  it("50 km, 60 dias e só Eventos", () => {
    expect(RAIO_PADRAO_MAPA_KM).toBe(50);
    expect(JANELA_PADRAO_MAPA_DIAS).toBe(60);
    expect(TIPO_PADRAO_MAPA).toBe("evento");
  });
});

describe("escolherTipo (seleção única)", () => {
  it("escolher outro tipo desliga o anterior", () => {
    expect(escolherTipo(["evento"], "role")).toEqual(["role"]);
    expect(escolherTipo(["role"], "servico")).toEqual(["servico"]);
  });
});

describe("filtrosDaUrl", () => {
  const base = { raioKm: 50 as const, tipos: ["evento" as const], dias: 60 as const };
  it("o atalho 'Ver no mapa' escolhe o tipo da aba e o raio", () => {
    expect(filtrosDaUrl(base, { tipos: "roles", raio: "25" })).toEqual({ raioKm: 25, tipos: ["role"], dias: 60 });
  });
  it("lista na URL vale só o primeiro tipo; inválido mantém o padrão", () => {
    expect(filtrosDaUrl(base, { tipos: "locais,eventos" }).tipos).toEqual(["local"]);
    expect(filtrosDaUrl(base, { tipos: "xyz" }).tipos).toEqual(["evento"]);
  });
});
