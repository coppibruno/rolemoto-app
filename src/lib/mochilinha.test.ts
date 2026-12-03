import { describe, expect, it } from "vitest";
import type { VinculoPublico } from "@/types/vinculo-mochilinha";
import { tipoContaDe, textoSeloCurto, textoSeloVinculo } from "./mochilinha";

const parceiro = (apelido: string) => ({ uid: apelido, nome: apelido, apelido, fotoUrl: "" });

describe("selo do vínculo", () => {
  it("mochilinha mostra a relação; outra mostra só mochilinha", () => {
    const esposa: VinculoPublico = {
      papel: "mochilinha",
      relacao: "esposa_companheira",
      parceiro: parceiro("beto"),
    };
    expect(textoSeloVinculo(esposa)).toBe("Esposa de @beto · mochilinha");
    expect(textoSeloVinculo({ ...esposa, relacao: "outra" })).toBe("Mochilinha de @beto");
  });

  it("piloto mostra quem leva", () => {
    expect(
      textoSeloVinculo({ papel: "piloto", relacao: "namorada", parceiro: parceiro("mel") }),
    ).toBe("Piloto de @mel");
  });

  it("selo curto do líder", () => {
    expect(textoSeloCurto([])).toBeNull();
    expect(
      textoSeloCurto([{ papel: "mochilinha", relacao: "amiga", parceiro: parceiro("beto") }]),
    ).toBe("Mochilinha de @beto");
    expect(
      textoSeloCurto([
        { papel: "piloto", relacao: "amiga", parceiro: parceiro("mel") },
        { papel: "piloto", relacao: "familiar", parceiro: parceiro("lia") },
      ]),
    ).toBe("Leva @mel +1");
  });

  it("conta antiga lê como piloto", () => {
    expect(tipoContaDe(undefined)).toBe("piloto");
    expect(tipoContaDe("mochilinha")).toBe("mochilinha");
  });
});
