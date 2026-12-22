import { describe, expect, it } from "vitest";
import { acaoDoToqueFoto } from "./toque-foto";

describe("toque na foto do Início (SPEC 092 AM16, bug de curtir em foto de clube)", () => {
  it("primeiro toque agenda a abertura da foto", () => {
    expect(acaoDoToqueFoto({ agora: 1000, ultimo: 0, podeCurtir: true })).toBe("agendar-abrir");
  });

  it("toque duplo curte quando a pessoa pode interagir", () => {
    expect(acaoDoToqueFoto({ agora: 1100, ultimo: 1000, podeCurtir: true })).toBe("curtir");
  });

  it("toque duplo NÃO curte nem mostra o coração para quem é de fora do clube", () => {
    expect(acaoDoToqueFoto({ agora: 1100, ultimo: 1000, podeCurtir: false })).toBe("manter");
  });

  it("toque fora da janela é um toque simples de novo", () => {
    expect(acaoDoToqueFoto({ agora: 2000, ultimo: 1000, podeCurtir: false })).toBe("agendar-abrir");
  });
});
