import { describe, expect, it } from "vitest";
import { destinoSeguro } from "./destino-pos-auth";

describe("destinoSeguro", () => {
  it("preserva detalhe de evento e local", () => {
    expect(destinoSeguro("/eventos/abc123")).toBe("/eventos/abc123");
    expect(destinoSeguro("/e/abc123")).toBe("/e/abc123");
    expect(destinoSeguro("/l/xyz789")).toBe("/l/xyz789");
    expect(destinoSeguro("/locais/xyz789")).toBe("/locais/xyz789");
    expect(destinoSeguro("/servicos/xyz789")).toBe("/servicos/xyz789");
  });

  it("preserva o perfil", () => {
    expect(destinoSeguro("/perfil")).toBe("/perfil");
  });

  it("rejeita destino inseguro", () => {
    expect(destinoSeguro("https://evil.example")).toBe("/");
    expect(destinoSeguro("/admin")).toBe("/");
  });
});
