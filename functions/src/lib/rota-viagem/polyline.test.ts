import {describe, expect, it} from "vitest";
import {decodificarPolyline} from "./polyline";

describe("decodificarPolyline", () => {
  it("decodifica o exemplo da documentação do Google", () => {
    const pontos = decodificarPolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
    expect(pontos).toEqual([
      {lat: 38.5, lng: -120.2},
      {lat: 40.7, lng: -120.95},
      {lat: 43.252, lng: -126.453},
    ]);
  });

  it("texto vazio ou truncado não quebra", () => {
    expect(decodificarPolyline("")).toEqual([]);
    expect(decodificarPolyline("_p~")).toEqual([]);
  });
});
