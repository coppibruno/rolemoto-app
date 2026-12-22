import { describe, expect, it } from "vitest";
import { frasePassouAberturas } from "./albuns-frase";

describe("AP14 — frase do contador de aberturas", () => {
  it("usa singular e plural", () => {
    expect(frasePassouAberturas(1)).toBe("Seus álbuns foram abertos 1 vez esta semana");
    expect(frasePassouAberturas(132)).toBe("Seus álbuns foram abertos 132 vezes esta semana");
    expect(frasePassouAberturas(0)).toBe("Seus álbuns foram abertos 0 vezes esta semana");
  });
});
