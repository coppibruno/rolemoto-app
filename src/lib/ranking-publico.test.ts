import { describe, expect, it } from "vitest";
import { medalhasDoRanking } from "./ranking-publico";
import type { ItemRankingPublico } from "@/types/ranking-publico";

const item = (uid: string, posicao: number, valor: number): ItemRankingPublico => ({
  posicao,
  uid,
  apelido: uid,
  fotoUrl: "",
  valor,
  eu: false,
  bandeiras: [],
});

describe("medalhasDoRanking", () => {
  it("1º ouro, 2º prata, 3º bronze; do 4º em diante nada", () => {
    const m = medalhasDoRanking([item("a", 1, 50), item("b", 2, 40), item("c", 3, 30), item("d", 4, 20)]);
    expect([...m.entries()]).toEqual([["a", "ouro"], ["b", "prata"], ["c", "bronze"]]);
  });
  it("empate no valor fica sem medalha; quem tem valor só seu mantém", () => {
    const m = medalhasDoRanking([item("a", 1, 50), item("b", 2, 40), item("c", 3, 40), item("d", 4, 10)]);
    expect([...m.entries()]).toEqual([["a", "ouro"]]);
  });
  it("todos empatados: ninguém leva", () => {
    expect(medalhasDoRanking([item("a", 1, 1), item("b", 2, 1)]).size).toBe(0);
  });
});
