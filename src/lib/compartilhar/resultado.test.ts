import { describe, expect, it } from "vitest";
import { AVISO, contaCompartilhamento, fechaDepoisDe, mensagemDoResultado } from "./resultado";

describe("SPEC 094 CP1 — aviso único e contagem", () => {
  it("só compartilhado e salvo contam (uma vez, quando conclui)", () => {
    expect(contaCompartilhamento("compartilhado")).toBe(true);
    expect(contaCompartilhamento("salvo")).toBe(true);
    for (const r of ["copiado", "cancelado", "erro", "desatualizado"] as const) {
      expect(contaCompartilhamento(r)).toBe(false);
    }
  });

  it("mesmos textos em todo lugar", () => {
    expect(mensagemDoResultado("copiado")).toBe("Link copiado");
    expect(mensagemDoResultado("erro")).toBe(AVISO.erro);
    expect(mensagemDoResultado("desatualizado")).toBe(AVISO.desatualizado);
    expect(mensagemDoResultado("salvo")).toBe(AVISO.salvo);
    expect(mensagemDoResultado("salvo", { linkCopiado: true })).toBe(AVISO.salvoComLink);
    expect(mensagemDoResultado("compartilhado")).toBeNull();
    expect(mensagemDoResultado("compartilhado", { linkCopiado: true })).toBe(AVISO.linkCopiadoStory);
    expect(mensagemDoResultado("cancelado")).toBeNull();
  });

  it("cancelar e erro não fecham a folha", () => {
    expect(fechaDepoisDe("cancelado")).toBe(false);
    expect(fechaDepoisDe("erro")).toBe(false);
    expect(fechaDepoisDe("compartilhado")).toBe(true);
  });
});
