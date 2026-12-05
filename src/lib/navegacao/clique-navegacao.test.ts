import { describe, expect, it } from "vitest";
import { cliqueNavegaParaOutraTela } from "./clique-navegacao";

const clique = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
const atual = { origin: "https://www.rolemoto.com.br", pathname: "/" };
const link = (href: string, extra: Partial<{ target: string; hasDownload: boolean }> = {}) => ({
  href,
  target: extra.target ?? null,
  hasDownload: extra.hasDownload ?? false,
});

describe("cliqueNavegaParaOutraTela", () => {
  it("link interno para outra tela", () => {
    expect(cliqueNavegaParaOutraTela(clique, link("/perfil"), atual)).toBe(true);
    expect(
      cliqueNavegaParaOutraTela(clique, link("https://www.rolemoto.com.br/meus-roles"), atual),
    ).toBe(true);
  });

  it("mesma tela (só query ou âncora) não conta", () => {
    expect(cliqueNavegaParaOutraTela(clique, link("/?aba=eventos"), atual)).toBe(false);
    expect(cliqueNavegaParaOutraTela(clique, link("#topo"), atual)).toBe(false);
  });

  it("outra origem, nova aba, download ou modificador não contam", () => {
    expect(cliqueNavegaParaOutraTela(clique, link("https://maps.google.com/x"), atual)).toBe(false);
    expect(cliqueNavegaParaOutraTela(clique, link("/perfil", { target: "_blank" }), atual)).toBe(false);
    expect(cliqueNavegaParaOutraTela(clique, link("/a.jpg", { hasDownload: true }), atual)).toBe(false);
    expect(cliqueNavegaParaOutraTela({ ...clique, ctrlKey: true }, link("/perfil"), atual)).toBe(false);
    expect(cliqueNavegaParaOutraTela({ ...clique, button: 1 }, link("/perfil"), atual)).toBe(false);
  });
});
