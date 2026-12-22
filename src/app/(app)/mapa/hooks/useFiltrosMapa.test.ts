import { describe, expect, it } from "vitest";
import { TIPOS_TODOS, escolherTipo, filtrosDaUrl } from "./useFiltrosMapa";
import { JANELA_PADRAO_MAPA_DIAS, RAIO_PADRAO_MAPA_KM, TIPO_PADRAO_MAPA } from "@/lib/mapa/tipos";

describe("padrões do Mapa", () => {
  it("50 km, 60 dias e só Eventos", () => {
    expect(RAIO_PADRAO_MAPA_KM).toBe(50);
    expect(JANELA_PADRAO_MAPA_DIAS).toBe(60);
    expect(TIPO_PADRAO_MAPA).toBe("evento");
  });
});

describe("escolherTipo", () => {
  it("escolher um tipo mostra só ele", () => {
    expect(escolherTipo(TIPOS_TODOS, "role")).toEqual(["role"]);
    expect(escolherTipo(["role"], "servico")).toEqual(["servico"]);
  });
  it("tocar no único ligado volta para todos", () => {
    expect(escolherTipo(["role"], "role")).toEqual(TIPOS_TODOS);
  });
});

describe("filtrosDaUrl (AM8: abre com todos os tipos)", () => {
  const base = { raioKm: 50 as const, tipos: TIPOS_TODOS, dias: 60 as const };
  it("não herda o tipo da aba de origem, só o raio", () => {
    const f = filtrosDaUrl(base, { tipos: "roles", raio: "25" });
    expect(f.tipos).toEqual(TIPOS_TODOS);
    expect(f.raioKm).toBe(25);
  });
  it("a Rota Biker não entra em 'todos'", () => {
    expect(TIPOS_TODOS).not.toContain("rotabiker");
    expect(TIPOS_TODOS).toContain("evento");
  });
});
