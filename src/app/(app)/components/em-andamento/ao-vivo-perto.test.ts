import { describe, expect, it } from "vitest";
import type { RoleAoVivoPerto } from "@/types/role";
import {
  detalheAoVivoPerto,
  dispensar,
  escolherAoVivoPerto,
  lerDispensados,
} from "./ao-vivo-perto";

const AGORA = 1_000_000;

const role = (id: string, extra: Partial<RoleAoVivoPerto> = {}): RoleAoVivoPerto => ({
  id,
  titulo: `Rolê ${id}`,
  fotoCapaUrl: "",
  distanciaKm: 12,
  localizacaoAoVivo: true,
  confirmados: 4,
  criador: { apelido: "lider", fotoUrl: "" },
  ...extra,
});

describe("lerDispensados", () => {
  it("ignora lixo e dispensas vencidas", () => {
    expect(lerDispensados(null, AGORA)).toEqual({});
    expect(lerDispensados("{quebrado", AGORA)).toEqual({});
    expect(
      lerDispensados(JSON.stringify({ a: AGORA + 1, b: AGORA - 1, c: "x" }), AGORA),
    ).toEqual({ a: AGORA + 1 });
  });

  it("dispensar vale por um dia", () => {
    const mapa = dispensar({}, "r1", AGORA);
    expect(lerDispensados(JSON.stringify(mapa), AGORA + 23 * 3_600_000)).toHaveProperty("r1");
    expect(lerDispensados(JSON.stringify(mapa), AGORA + 25 * 3_600_000)).toEqual({});
  });
});

describe("escolherAoVivoPerto", () => {
  it("pega o primeiro (mais perto) não fechado e conta os outros", () => {
    const lista = [role("a"), role("b"), role("c")];
    expect(escolherAoVivoPerto(lista, {})).toEqual({ role: lista[0], outros: 2 });
    expect(escolherAoVivoPerto(lista, { a: AGORA })).toEqual({ role: lista[1], outros: 1 });
  });

  it("tudo fechado ou lista vazia: sem banner", () => {
    expect(escolherAoVivoPerto([], {})).toBeNull();
    expect(escolherAoVivoPerto([role("a")], { a: AGORA })).toBeNull();
  });
});

describe("detalheAoVivoPerto", () => {
  it("monta distância, líder, pilotos e mapa", () => {
    expect(detalheAoVivoPerto(role("a"))).toBe("a 12 km · @lider · 4 pilotos · mapa ao vivo");
    expect(
      detalheAoVivoPerto(role("a", { distanciaKm: 0, confirmados: 1, localizacaoAoVivo: false })),
    ).toBe("pertinho de você · @lider · 1 piloto");
  });
});
