import { describe, expect, it } from "vitest";
import { compararVersoes, situacaoVersao, urlLoja } from "./versao-app";

describe("compararVersoes", () => {
  it("compara número a número, não como texto", () => {
    expect(compararVersoes("1.0.9", "1.0.10")).toBe(-1);
    expect(compararVersoes("1.0.10", "1.0.9")).toBe(1);
    expect(compararVersoes("1.1", "1.0.9")).toBe(1);
  });

  it("parte que falta conta como zero", () => {
    expect(compararVersoes("1.0", "1.0.0")).toBe(0);
    expect(compararVersoes("1.0", "1.0.4")).toBe(-1);
  });

  it("ignora sufixo e rejeita texto inválido", () => {
    expect(compararVersoes("1.0.4-beta", "1.0.4")).toBe(0);
    expect(compararVersoes("abc", "1.0.0")).toBeNull();
    expect(compararVersoes("", "1.0.0")).toBeNull();
  });
});

describe("situacaoVersao", () => {
  const versoes = { ultima: "1.0.9", minima: "1.0.5" };

  it("na última ou acima está em dia", () => {
    expect(situacaoVersao("1.0.9", versoes)).toBe("em_dia");
    expect(situacaoVersao("1.1.0", versoes)).toBe("em_dia");
  });

  it("entre a mínima e a última está desatualizada", () => {
    expect(situacaoVersao("1.0.5", versoes)).toBe("desatualizada");
    expect(situacaoVersao("1.0.8", versoes)).toBe("desatualizada");
  });

  it("abaixo da mínima é obrigatória", () => {
    expect(situacaoVersao("1.0.4", versoes)).toBe("obrigatoria");
  });

  it("versão ilegível não bloqueia ninguém", () => {
    expect(situacaoVersao("dev", versoes)).toBe("em_dia");
  });
});

describe("urlLoja", () => {
  it("leva para a loja da plataforma", () => {
    expect(urlLoja("android")).toContain("play.google.com");
    expect(urlLoja("ios")).toContain("apps.apple.com");
  });
});
