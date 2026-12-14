import {describe, expect, it} from "vitest";
import {
  agregadoCheckinVazio,
  aplicarCheckinUnico,
  normalizarSelos,
  numeroRotaBikerValido,
  paraSeloDoLocal,
} from "./selos";

describe("carimbo Rota Biker", () => {
  it("o selo guarda o número do monumento; ponto comum fica sem número", () => {
    expect(paraSeloDoLocal("rota-biker-07", " Container da Serra ", "bar_moto_point", 7))
      .toEqual({localId: "rota-biker-07", nome: "Container da Serra", categoria: "bar_moto_point", rotaBikerNumero: 7});
    expect(paraSeloDoLocal("l1", "Posto", "posto")).toEqual({localId: "l1", nome: "Posto", categoria: "posto"});
    expect(paraSeloDoLocal("l1", "Posto", "posto", null)).not.toHaveProperty("rotaBikerNumero");
  });

  it("número inválido não vira carimbo", () => {
    for (const ruim of [0, -1, 1.5, 1000, "7", null, undefined, NaN]) {
      expect(numeroRotaBikerValido(ruim)).toBeNull();
    }
    expect(numeroRotaBikerValido(47)).toBe(47);
  });

  it("check-in no ponto Rota Biker ganha o carimbo, uma vez só", () => {
    const vazio = agregadoCheckinVazio();
    const a = aplicarCheckinUnico(vazio, "rota-biker-12", "Centro Cultural Movimento", "bar_moto_point", 12);
    expect(a.selos[0]).toMatchObject({localId: "rota-biker-12", rotaBikerNumero: 12});
    expect(a.locaisVisitadosUnicos).toBe(1);
    // repetir o check-in não duplica nem muda nada
    expect(aplicarCheckinUnico(a, "rota-biker-12", "Centro Cultural Movimento", "bar_moto_point", 12)).toBe(a);
  });

  it("dois monumentos dão dois carimbos, o mais novo primeiro", () => {
    let a = aplicarCheckinUnico(agregadoCheckinVazio(), "rota-biker-06", "Rota Bike Café", "bar_moto_point", 6);
    a = aplicarCheckinUnico(a, "rota-biker-07", "Container da Serra", "bar_moto_point", 7);
    expect(a.selos.map((s) => s.rotaBikerNumero)).toEqual([7, 6]);
    expect(a.locaisVisitadosUnicos).toBe(2);
  });

  it("selo antigo de um ponto que virou Rota Biker ganha o número, sem contar visita nova", () => {
    const antigo = aplicarCheckinUnico(agregadoCheckinVazio(), "rota-biker-09", "Posto Rota 090", "bar_moto_point");
    expect(antigo.selos[0]).not.toHaveProperty("rotaBikerNumero");
    const novo = aplicarCheckinUnico(antigo, "rota-biker-09", "Posto Rota 090", "bar_moto_point", 9);
    expect(novo.selos[0].rotaBikerNumero).toBe(9);
    expect(novo.locaisVisitadosUnicos).toBe(1);
  });

  it("normalizarSelos preserva o número e ignora lixo", () => {
    const lidos = normalizarSelos([
      {localId: "a", nome: "A", categoria: "posto"},
      {localId: "b", nome: "B", categoria: "bar_moto_point", rotaBikerNumero: 5},
      {localId: "c", nome: "C", categoria: "bar_moto_point", rotaBikerNumero: "x"},
      {localId: "", nome: "D", categoria: "posto"},
    ]);
    expect(lidos).toEqual([
      {localId: "a", nome: "A", categoria: "posto"},
      {localId: "b", nome: "B", categoria: "bar_moto_point", rotaBikerNumero: 5},
      {localId: "c", nome: "C", categoria: "bar_moto_point"},
    ]);
  });
});
