import { describe, expect, it } from "vitest";
import { carimbosRotaBiker, ehCarimboRotaBiker, iconeSelo, numeroCarimbo, paradasComuns } from "./selos";
import type { SeloPublico } from "@/types/selo";

const comum: SeloPublico = { localId: "l1", nome: "Posto", categoria: "posto" };
const rb = (n: number): SeloPublico => ({ localId: `rota-biker-${n}`, nome: `P${n}`, categoria: "bar_moto_point", rotaBikerNumero: n });

describe("carimbos Rota Biker", () => {
  it("separa carimbos de paradas comuns", () => {
    const todos = [comum, rb(12), rb(6)];
    expect(carimbosRotaBiker(todos).map((s) => s.rotaBikerNumero)).toEqual([6, 12]);
    expect(paradasComuns(todos)).toEqual([comum]);
  });
  it("número com dois dígitos e ícone de bandeira", () => {
    expect(numeroCarimbo(7)).toBe("07");
    expect(numeroCarimbo(44)).toBe("44");
    expect(iconeSelo(rb(7))).toBe("flag");
    expect(iconeSelo(comum)).toBe("local_gas_station");
    expect(ehCarimboRotaBiker(comum)).toBe(false);
  });
});
