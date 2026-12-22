import {describe, expect, it} from "vitest";
import {locaisParecidos} from "./local-duplicado";

const cafe = {id: "a", nome: "Café Mirante", endereco: "Rua A", lat: -26.9, lng: -49.07, tipo: "local" as const};
const longe = {...cafe, id: "b", nome: "Longe", lat: -27.5};
const oficina = {...cafe, id: "c", nome: "Oficina", tipo: "servico" as const};

describe("locaisParecidos", () => {
  it("devolve só o mesmo tipo dentro de 300 m, com a distância", () => {
    const r = locaisParecidos([cafe, longe, oficina], {lat: -26.9015, lng: -49.07, tipo: "local"});
    expect(r.map((x) => x.id)).toEqual(["a"]);
    expect(r[0].distanciaM).toBeGreaterThan(100);
    expect(r[0].distanciaM).toBeLessThan(300);
  });
  it("serviço não é duplicado de local", () => {
    expect(locaisParecidos([oficina], {lat: -26.9, lng: -49.07, tipo: "local"})).toEqual([]);
  });
});
