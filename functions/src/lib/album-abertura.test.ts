import {describe, expect, it} from "vitest";
import {ehRoboConhecido, somarAberturas} from "./album-abertura";

describe("AP14 — abertura de álbum", () => {
  it("robôs que se identificam não somam; navegador comum soma", () => {
    expect(ehRoboConhecido("Googlebot/2.1 (+http://www.google.com/bot.html)")).toBe(true);
    expect(ehRoboConhecido("WhatsApp/2.23 A")).toBe(true);
    expect(ehRoboConhecido("facebookexternalhit/1.1")).toBe(true);
    expect(ehRoboConhecido("")).toBe(true);
    expect(ehRoboConhecido(null)).toBe(true);
    expect(
      ehRoboConhecido("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"),
    ).toBe(false);
  });

  it("soma só o campo abertura de todos os álbuns e dias", () => {
    expect(
      somarAberturas([
        [{contagens: {abertura: 3}}, {contagens: {abertura: 2, outro: 9}}],
        [],
        [{contagens: {}}, {contagens: {abertura: 5}}],
      ]),
    ).toBe(10);
  });
});
