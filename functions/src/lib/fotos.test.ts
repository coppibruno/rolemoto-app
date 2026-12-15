import {describe, expect, it} from "vitest";
import {achatarAlbuns, cursorDe, deEvento, deRole, paginarFotos} from "./fotos";
import type {Role} from "../types/role";
import type {Evento} from "../types/evento";

const evento = (id: string, lat: number, albuns: [string, string, string][]): Evento => ({
  id,
  titulo: `Evento ${id}`,
  local: {lat, lng: -49, endereco: "Rua X", nome: "Ponto"},
  albuns: albuns.map(([aid, createdAt, criadoPor]) => ({id: aid, url: `https://x/${aid}`, createdAt, criadoPor})),
  informacoes: "",
} as unknown as Evento);

describe("FT3 — lista de fotos", () => {
  const eventos = [
    evento("e1", -27, [["a1", "2026-12-01T10:00:00Z", "u1"], ["a2", "2026-12-03T10:00:00Z", "u2"]]),
    evento("e2", -27, [["a3", "2026-12-02T10:00:00Z", "u1"]]),
    evento("e3", -10, [["a4", "2026-12-05T10:00:00Z", "u1"]]),
    evento("e4", -27, []),
  ];
  it("um item por álbum, mais recente primeiro", () => {
    const itens = achatarAlbuns(eventos.map(deEvento), null);
    expect(itens.map((i) => i.albumId)).toEqual(["a4", "a2", "a3", "a1"]);
  });
  it("respeita raio e busca", () => {
    const origem = {lat: -27, lng: -49, raioKm: 25 as const};
    expect(achatarAlbuns(eventos.map(deEvento), origem).map((i) => i.albumId)).toEqual(["a2", "a3", "a1"]);
    expect(achatarAlbuns(eventos.map(deEvento), null, "evento e2").map((i) => i.albumId)).toEqual(["a3"]);
  });
  it("pagina por cursor createdAt|albumId", () => {
    const itens = achatarAlbuns(eventos.map(deEvento), null);
    const p1 = paginarFotos(itens, null, 2)!;
    expect(p1.pagina.map((i) => i.albumId)).toEqual(["a4", "a2"]);
    expect(p1.proximoCursor).toBe(cursorDe(p1.pagina[1]));
    const p2 = paginarFotos(itens, p1.proximoCursor, 2)!;
    expect(p2.pagina.map((i) => i.albumId)).toEqual(["a3", "a1"]);
    expect(p2.proximoCursor).toBeNull();
    expect(paginarFotos(itens, "lixo", 2)).toBeUndefined();
  });
  it("mistura rolê e evento, com tipo e busca próprios", () => {
    const role = {
      id: "r1", titulo: "Motociata de natal", descricao: "", dataHoraSaida: "2026-12-10T10:00:00Z",
      fotoCapaUrl: "", localSaida: {lat: -27, lng: -49, endereco: "Blumenau", nome: ""},
      destinoFinal: {lat: -27, lng: -49, endereco: "Praça", nome: ""},
      albuns: [{id: "ar1", url: "https://x/ar1", createdAt: "2026-12-06T10:00:00Z", criadoPor: "u1"}],
    } as unknown as Role;
    const itens = achatarAlbuns([...eventos.map(deEvento), deRole(role)], null);
    expect(itens.map((i) => i.albumId)).toEqual(["ar1", "a4", "a2", "a3", "a1"]);
    expect(itens[0].fonte.tipo).toBe("role");
    expect(achatarAlbuns([deRole(role)], null, "motociata")).toHaveLength(1);
    expect(achatarAlbuns([deRole(role)], null, "xyz")).toHaveLength(0);
  });
});
