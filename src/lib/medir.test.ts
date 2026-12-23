import { beforeEach, describe, expect, it, vi } from "vitest";

const distribution = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ metrics: { distribution } }));

import { medir, telaSemIds } from "./medir";

describe("telaSemIds", () => {
  it("troca ids, apelidos e slugs pelo nome do parâmetro", () => {
    expect(telaSemIds("/roles/abc123/ao-vivo", { id: "abc123" })).toBe("/roles/:id/ao-vivo");
    expect(telaSemIds("/piloto/joao", { apelido: "joao" })).toBe("/piloto/:apelido");
    expect(telaSemIds("/mapa", {})).toBe("/mapa");
    expect(telaSemIds("/", null)).toBe("/");
  });
});

describe("medir", () => {
  beforeEach(() => {
    distribution.mockReset();
  });

  it("registra em milissegundos com o rótulo", () => {
    medir("troca_tela", 420.6, "/roles/:id");
    expect(distribution).toHaveBeenCalledWith("rolemoto.troca_tela", 421, {
      unit: "millisecond",
      attributes: { detalhe: "/roles/:id" },
    });
  });

  it("ignora valor impossível e nunca lança", () => {
    medir("abertura", Number.NaN);
    medir("abertura", -1);
    expect(distribution).not.toHaveBeenCalled();
    distribution.mockImplementation(() => {
      throw new Error("sentry fora");
    });
    expect(() => medir("abertura", 10)).not.toThrow();
  });
});
