import {describe, expect, it} from "vitest";
import {APELIDOS_MAPA_PADRAO, chaveApelido, lerConfigMapa, mapaLiberadoPara} from "./mapa-acesso";

const config = lerConfigMapa(null);

describe("liberação parcial do Mapa", () => {
  it("a lista padrão tem as 5 pessoas do teste", () => {
    expect(APELIDOS_MAPA_PADRAO.map(chaveApelido)).toEqual([
      "rique.adventure", "coppiz900", "kistnerkevin", "alemao", "larifer",
    ]);
  });
  it("libera pelo apelido, sem @, sem acento e sem diferença de maiúscula", () => {
    for (const apelido of ["rique.adventure", "@Coppiz900", "KistnerKevin", "alemão", "Alemao", "@Larifer"]) {
      expect(mapaLiberadoPara({apelido, admin: false}, config)).toBe(true);
    }
  });
  it("quem não está na lista continua sem o Mapa", () => {
    expect(mapaLiberadoPara({apelido: "outro_piloto", admin: false}, config)).toBe(false);
    expect(mapaLiberadoPara({apelido: "", admin: false}, config)).toBe(false);
    expect(mapaLiberadoPara(null, config)).toBe(false);
    // parecido não basta
    expect(mapaLiberadoPara({apelido: "larifer2", admin: false}, config)).toBe(false);
  });
  it("admin sempre tem", () => {
    expect(mapaLiberadoPara({apelido: "qualquer", admin: true}, config)).toBe(true);
  });
  it("config/mapa amplia a lista ou libera todos, sem tirar a lista padrão", () => {
    const ampliada = lerConfigMapa({apelidos: ["@novato", 42], todos: false});
    expect(mapaLiberadoPara({apelido: "novato"}, ampliada)).toBe(true);
    expect(mapaLiberadoPara({apelido: "larifer"}, ampliada)).toBe(true);
    expect(mapaLiberadoPara({apelido: "outro"}, lerConfigMapa({todos: true}))).toBe(true);
  });
});
