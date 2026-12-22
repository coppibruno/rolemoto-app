import { describe, expect, it } from "vitest";
import { LIMITE_ENCOLHEU_PX, tecladoAberto } from "./useTecladoAberto";

describe("tecladoAberto", () => {
  it("abre quando há campo focado e a tela encolheu", () => {
    expect(tecladoAberto(true, 800, 800 - LIMITE_ENCOLHEU_PX - 1)).toBe(true);
  });
  it("não abre sem campo focado", () => {
    expect(tecladoAberto(false, 800, 400)).toBe(false);
  });
  it("não abre quando a tela não encolheu", () => {
    expect(tecladoAberto(true, 800, 790)).toBe(false);
  });
});
