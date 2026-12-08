import { describe, expect, it } from "vitest";
import type { ComentarioPost } from "@/types/post-foto";
import { agruparConversas } from "./agrupar-conversas";

const c = (id: string, respostaA?: string): ComentarioPost => ({
  id,
  texto: id,
  createdAt: "",
  podeApagar: false,
  autor: { uid: "u", apelido: "u", fotoUrl: "" },
  respostaA: respostaA ? { id: respostaA, uid: "x", apelido: "x" } : null,
});

describe("agruparConversas", () => {
  it("respostas ficam sob a raiz, em ordem cronológica", () => {
    // API: mais novo primeiro.
    const api = [c("r2", "a"), c("b"), c("r1", "a"), c("a")];
    expect(
      agruparConversas(api).map(({ raiz, respostas }) => [raiz.id, respostas.map((r) => r.id)]),
    ).toEqual([
      ["a", ["r1", "r2"]],
      ["b", []],
    ]);
  });

  it("resposta sem a raiz carregada aparece solta", () => {
    expect(agruparConversas([c("r1", "sumiu"), c("a")]).map((g) => g.raiz.id)).toEqual([
      "a",
      "r1",
    ]);
  });
});
