import {describe, expect, it} from "vitest";
import {mapearLugaresPlaces, montarLabelPlaces} from "./places-busca";

describe("busca de endereço no Places", () => {
  it("label não repete o nome nem o país", () => {
    expect(montarLabelPlaces("R. XV de Novembro, 100", "R. XV de Novembro, 100 - Centro, Blumenau - SC, Brasil"))
      .toBe("R. XV de Novembro, 100 - Centro, Blumenau - SC");
    expect(montarLabelPlaces("Posto Shell", "Av. Brasil, 5 - Centro, Itajaí - SC, Brasil"))
      .toBe("Posto Shell - Av. Brasil, 5 - Centro, Itajaí - SC");
  });

  it("descarta fora do Sul, sem coordenada e repetidos", () => {
    const lugar = (lat: number, lng: number) => ({
      displayName: {text: "A"},
      formattedAddress: "Rua A",
      location: {latitude: lat, longitude: lng},
    });
    const itens = mapearLugaresPlaces(
      [lugar(-26.9, -49.0), lugar(-26.9, -49.0), lugar(-23.5, -46.6), {displayName: {text: "x"}}],
      true,
    );
    expect(itens).toHaveLength(1);
    expect(mapearLugaresPlaces([lugar(-23.5, -46.6)], false)).toHaveLength(1);
  });
});
