import {describe, expect, it} from "vitest";
import {
  combinaComBusca,
  desdeDoPeriodo,
  lerPeriodo,
  montarCupomAberto,
  montarDisponiveis,
} from "./meus-cupons";
import type {OfertaLocal} from "../types/oferta-local";

const oferta = (extra: Partial<OfertaLocal> = {}): OfertaLocal => ({
  id: "o1",
  localId: "l1",
  titulo: "10% no café",
  tipo: "percentual",
  valor: 10,
  codigo: "CAFE10",
  regra: "Mostre o código",
  tetoDia: null,
  dias: [],
  horaInicio: null,
  horaFim: null,
  ativa: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...extra,
});

const doc = {
  id: "u_o1_2026-12-01",
  ofertaId: "o1",
  localId: "l1",
  createdAt: "2026-12-01T15:00:00.000Z",
  titulo: null,
  rotulo: null,
  localNome: null,
  localTipo: null,
};
const agora = new Date("2026-12-18T15:00:00.000Z");

describe("período", () => {
  it("lê só valores conhecidos", () => {
    expect(lerPeriodo("30d")).toBe("30d");
    expect(lerPeriodo("6m")).toBe("6m");
    expect(lerPeriodo("x")).toBe("tudo");
  });
  it("tudo não tem limite de data", () => {
    expect(desdeDoPeriodo("tudo", agora)).toBeUndefined();
    expect(desdeDoPeriodo("30d", agora)?.toISOString()).toBe("2026-11-18T15:00:00.000Z");
  });
});

describe("busca por nome", () => {
  it("ignora acento e caixa", () => {
    expect(combinaComBusca("Café da Serra", "cafe")).toBe(true);
    expect(combinaComBusca("Café da Serra", "oficina")).toBe(false);
    expect(combinaComBusca("Café da Serra", "")).toBe(true);
  });
});

describe("montarCupomAberto", () => {
  it("usa a cópia gravada na abertura", () => {
    const item = montarCupomAberto(
      {...doc, titulo: "Antigo", rotulo: "5%", localNome: "Café", localTipo: "local"},
      oferta({titulo: "Novo"}),
      {nome: "Outro"},
      agora,
    );
    expect(item).toMatchObject({titulo: "Antigo", rotulo: "5%", localNome: "Café", encerrada: false});
  });
  it("cupom antigo sem cópia mostra o que ainda existe", () => {
    const item = montarCupomAberto(doc, oferta(), {nome: "Café da Serra"}, agora);
    expect(item).toMatchObject({titulo: "10% no café", rotulo: "10%", localNome: "Café da Serra"});
  });
  it("oferta apagada ou pausada vira encerrada", () => {
    expect(montarCupomAberto(doc, null, null, agora).encerrada).toBe(true);
    expect(montarCupomAberto(doc, oferta({ativa: false}), null, agora).encerrada).toBe(true);
  });
});

describe("fora do horário e usado", () => {
  it("fora do horário não é encerrada e diz quando vale", () => {
    const item = montarCupomAberto(doc, oferta({horaInicio: "17:00", horaFim: "19:00"}), null, agora, true);
    expect(item.encerrada).toBe(false);
    expect(item.foraDoHorario).toEqual({dias: [], horaInicio: "17:00", horaFim: "19:00"});
    expect(item.usado).toBe(true);
  });
});

describe("montarDisponiveis", () => {
  const locais = new Map([
    ["l1", {nome: "Perto", lat: -26.9, lng: -49.07, tipo: "local" as const}],
    ["l2", {nome: "Longe", lat: -27.6, lng: -48.5, tipo: "servico" as const}],
  ]);
  it("ordena do mais perto para o mais longe e ignora oferta fora do ar", () => {
    const itens = montarDisponiveis(
      [
        oferta({id: "o2", localId: "l2"}),
        oferta({id: "o1", localId: "l1"}),
        oferta({id: "o3", localId: "l1", ativa: false}),
      ],
      locais,
      {lat: -26.9, lng: -49.07},
      agora,
    );
    expect(itens.map((i) => i.ofertaId)).toEqual(["o1", "o2"]);
    expect(itens[0].distanciaKm).toBe(0);
  });
  it("sem posição ordena por nome", () => {
    const itens = montarDisponiveis(
      [oferta({id: "o2", localId: "l2"}), oferta({id: "o1", localId: "l1"})],
      locais,
      null,
      agora,
    );
    expect(itens.map((i) => i.localNome)).toEqual(["Longe", "Perto"]);
    expect(itens[0].distanciaKm).toBeNull();
  });
  it("esgotada vai para o fim com a data; uso único já usado sai", () => {
    const itens = montarDisponiveis(
      [
        oferta({id: "o1", localId: "l1", limiteUso: {vezes: 1, periodo: "mes"}}),
        oferta({id: "o2", localId: "l2"}),
        oferta({id: "o3", localId: "l1", limiteUso: {vezes: 1, periodo: "total"}}),
      ],
      locais,
      {lat: -26.9, lng: -49.07},
      agora,
      [{ofertaId: "o1", createdAt: "2026-12-02T12:00:00Z"}, {ofertaId: "o3", createdAt: "2025-01-02T12:00:00Z"}],
    );
    expect(itens.map((i) => [i.ofertaId, i.liberaEm])).toEqual([["o2", null], ["o1", "2027-01-01T03:00:00.000Z"]]);
  });
});
