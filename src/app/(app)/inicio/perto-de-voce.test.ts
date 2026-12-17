import { describe, expect, it } from "vitest";
import type { EventoFeedItem } from "@/types/evento";
import { cidadeDoEndereco, montarItensPerto, rotuloData } from "./perto-de-voce";

const evento = (id: string, quando: string, extra: Partial<EventoFeedItem> = {}) =>
  ({
    id,
    titulo: `Evento ${id}`,
    dataHoraAbertura: quando,
    cancelada: false,
    dataHoraEncerramento: null,
    fotoCapaUrl: "",
    distanciaKm: 30,
    local: { lat: 0, lng: 0, nome: "", endereco: "Petrobras, Pocinho, Ilhota - SC" },
    ...extra,
  }) as EventoFeedItem;

// Sábado, 05/12/2026 18:40 em São Paulo.
const AGORA = new Date("2026-12-05T21:40:00Z");

describe("cidadeDoEndereco", () => {
  it.each([
    ["Kdog Lanches, Centro, Rio do Sul - SC", "Rio do Sul"],
    ["Porto Vitória, PR", "Porto Vitória"],
    ["Brusque, Santa Catarina, Região Sul, Brasil", "Brusque"],
    [
      "Parque da Fenachamp, São Miguel, Garibaldi, Rio Grande do Sul, Região Sul, 95720-000, Brasil",
      "Garibaldi",
    ],
    ["Avenida Maurilio Kfouri, Mar Grosso, Laguna - SC", "Laguna"],
  ])("%s → %s", (endereco, cidade) => {
    expect(cidadeDoEndereco(endereco)).toBe(cidade);
  });

  it("sem estado no texto, não chuta", () => {
    expect(cidadeDoEndereco("Rua das Flores, 120")).toBeNull();
  });
});

describe("montarItensPerto", () => {
  it("só os próximos 30 dias, por data, com a capa", () => {
    const itens = montarItensPerto({
      agora: AGORA,
      eventos: [
        evento("longe-no-tempo", "2027-02-20T11:00:00Z", { distanciaKm: 5 }),
        evento("navegantes", "2026-12-06T14:00:00Z", { distanciaKm: 44 }),
        evento("ilhota", "2026-12-13T17:00:00Z", { distanciaKm: 23, fotoCapaUrl: "https://capa/ilhota.jpg" }),
        evento("rio-do-sul", "2026-12-13T15:00:00Z", { distanciaKm: 67 }),
      ],
    });
    expect(itens.map((i) => i.id)).toEqual(["navegantes", "rio-do-sul", "ilhota"]);
    expect(itens[2]).toMatchObject({
      href: "/eventos/ilhota",
      onde: "Ilhota",
      distanciaKm: 23,
      fotoUrl: "https://capa/ilhota.jpg",
    });
  });

  it("na mesma data, o mais perto vem primeiro", () => {
    const itens = montarItensPerto({
      agora: AGORA,
      eventos: [
        evento("longe", "2026-12-20T15:00:00Z", { distanciaKm: 50 }),
        evento("perto", "2026-12-20T15:00:00Z", { distanciaKm: 10 }),
        evento("antes", "2026-12-07T15:00:00Z", { distanciaKm: 90 }),
      ],
    });
    expect(itens.map((i) => i.id)).toEqual(["antes", "perto", "longe"]);
  });

  it("sem localização ordena pela data", () => {
    const semDistancia = (id: string, quando: string) =>
      ({ ...evento(id, quando), distanciaKm: undefined }) as unknown as EventoFeedItem;
    const itens = montarItensPerto({
      agora: AGORA,
      eventos: [semDistancia("dia13", "2026-12-13T17:00:00Z"), semDistancia("dia6", "2026-12-06T14:00:00Z")],
    });
    expect(itens.map((i) => i.id)).toEqual(["dia6", "dia13"]);
    expect(itens[0].distanciaKm).toBeNull();
  });

  it("deixa de fora cancelado e o que já acabou, mas mantém o que está acontecendo", () => {
    const itens = montarItensPerto({
      agora: AGORA,
      eventos: [
        evento("cancelado", "2026-12-06T14:00:00Z", { cancelada: true }),
        evento("acabou", "2026-12-05T12:00:00Z", { dataHoraEncerramento: "2026-12-05T18:00:00Z" }),
        evento("rolando", "2026-12-05T12:00:00Z", { dataHoraEncerramento: "2026-12-06T02:00:00Z" }),
      ],
    });
    expect(itens.map((i) => i.id)).toEqual(["rolando"]);
  });

  it("mostra no máximo 8", () => {
    const eventos = Array.from({ length: 12 }, (_, i) =>
      evento(`e${i}`, `2026-12-${String(7 + i).padStart(2, "0")}T15:00:00Z`),
    );
    expect(montarItensPerto({ agora: AGORA, eventos })).toHaveLength(8);
  });

  it("o destaque fica no topo, fora do filtro de 30 dias e do limite de 8", () => {
    const outros = Array.from({ length: 10 }, (_, i) =>
      evento(`e${i}`, `2026-12-${String(7 + i).padStart(2, "0")}T15:00:00Z`, { distanciaKm: 1 }),
    );
    const itens = montarItensPerto({
      agora: AGORA,
      eventos: [
        evento("dest", "2027-03-01T15:00:00Z", {
          destaque: true,
          distanciaKm: 90,
          cupom: { titulo: "Energético" },
        }),
        ...outros,
      ],
    });
    expect(itens).toHaveLength(9);
    expect(itens[0]).toMatchObject({ id: "dest", destaque: true });
    expect(itens[0].cupom?.titulo).toBe("Energético");
    expect(itens.slice(1).every((i) => !i.destaque)).toBe(true);
  });

  it("sem cidade reconhecível usa o nome do local", () => {
    const [item] = montarItensPerto({
      agora: AGORA,
      eventos: [
        evento("x", "2026-12-06T14:00:00Z", {
          local: { lat: 0, lng: 0, nome: "Velharia", endereco: "2192, Itoupava Seca" },
        }),
      ],
    });
    expect(item.onde).toBe("Velharia");
  });
});

describe("rotuloData", () => {
  it("hoje e amanhã ficam em destaque, no fuso de São Paulo", () => {
    expect(rotuloData("2026-12-05T22:00:00Z", AGORA)).toEqual({
      dia: "05",
      legenda: "Hoje",
      destaque: true,
      hora: "19h",
    });
    // 02:30 UTC do dia 6 ainda é 05/12 23h30 em São Paulo.
    expect(rotuloData("2026-12-06T02:30:00Z", AGORA)).toMatchObject({ legenda: "Hoje", hora: "23h30" });
    expect(rotuloData("2026-12-06T14:00:00Z", AGORA)).toMatchObject({ legenda: "Amanhã", destaque: true });
  });

  it("outros dias mostram mês e dia da semana", () => {
    expect(rotuloData("2026-12-13T17:00:00Z", AGORA)).toEqual({
      dia: "13",
      legenda: "dez · dom",
      destaque: false,
      hora: "14h",
    });
  });
});
