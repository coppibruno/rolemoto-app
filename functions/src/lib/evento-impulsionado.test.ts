import {describe, expect, it} from "vitest";
import {
  conflitoRegiao,
  escolherDestaque,
  impulsionamentoAtivo,
  validarImpulsionamento,
  type EventoImpulsionavel,
} from "./evento-impulsionado";

const agora = new Date("2026-12-20T15:00:00Z");

const evento = (id: string, extra: Partial<EventoImpulsionavel> = {}): EventoImpulsionavel => ({
  id,
  titulo: `Evento ${id}`,
  local: {lat: -26.30, lng: -48.85, endereco: "x", nome: "x"},
  cancelada: false,
  participacao: "aberto",
  dataHoraAbertura: "2026-12-21T01:00:00Z",
  dataHoraEncerramento: "2026-12-21T05:00:00Z",
  impulsionamento: {
    inicio: "2026-12-20T00:00:00Z",
    fim: "2026-12-21T05:00:00Z",
    porUid: "a",
    atualizadoEm: "2026-12-19T00:00:00Z",
  },
  ...extra,
});

describe("impulsionamentoAtivo", () => {
  it("ativo dentro do período", () => {
    expect(impulsionamentoAtivo(evento("a"), agora)).toBe(true);
  });
  it("sem impulsionamento, antes do início ou no fim exato", () => {
    expect(impulsionamentoAtivo(evento("a", {impulsionamento: null}), agora)).toBe(false);
    expect(impulsionamentoAtivo(evento("a"), new Date("2026-12-19T00:00:00Z"))).toBe(false);
    expect(impulsionamentoAtivo(evento("a"), new Date("2026-12-21T05:00:00Z"))).toBe(false);
  });
  it("cancelado, com sigilo ou encerrado saem do destaque", () => {
    expect(impulsionamentoAtivo(evento("a", {cancelada: true}), agora)).toBe(false);
    expect(impulsionamentoAtivo(evento("a", {participacao: "fechado"}), agora)).toBe(false);
    expect(impulsionamentoAtivo(evento("a", {
      dataHoraEncerramento: "2026-12-20T10:00:00Z",
      impulsionamento: {inicio: "2026-12-19T00:00:00Z", fim: "2026-12-21T00:00:00Z",
        porUid: "a", atualizadoEm: ""},
    }), agora)).toBe(false);
  });
});

describe("escolherDestaque", () => {
  const perto = evento("perto", {local: {lat: -26.5, lng: -48.85, endereco: "", nome: ""}});
  const longe = evento("longe", {local: {lat: -28.0, lng: -48.85, endereco: "", nome: ""}});
  it("o mais próximo dentro de 100 km", () => {
    const ponto = {lat: -26.3, lng: -48.85};
    expect(escolherDestaque([longe, perto], ponto)?.id).toBe("perto");
  });
  it("fora do raio → null", () => {
    expect(escolherDestaque([longe], {lat: -26.3, lng: -48.85})).toBeNull();
  });
  it("sem ponto → o de início mais antigo", () => {
    const antigo = evento("antigo", {
      impulsionamento: {inicio: "2026-12-10T00:00:00Z", fim: "2026-12-21T05:00:00Z",
        porUid: "a", atualizadoEm: ""},
    });
    expect(escolherDestaque([perto, antigo, longe], null)?.id).toBe("antigo");
    expect(escolherDestaque([], null)).toBeNull();
  });
});

describe("conflitoRegiao", () => {
  const novo = {
    id: "n", local: {lat: -26.3, lng: -48.85},
    inicio: "2026-12-20T00:00:00Z", fim: "2026-12-21T00:00:00Z",
  };
  it("a 60 km com período sobreposto conflita", () => {
    const outro = evento("o", {local: {lat: -26.84, lng: -48.85, endereco: "", nome: ""}});
    expect(conflitoRegiao(novo, [outro])?.id).toBe("o");
  });
  it("a 200 km não conflita", () => {
    const outro = evento("o", {local: {lat: -28.1, lng: -48.85, endereco: "", nome: ""}});
    expect(conflitoRegiao(novo, [outro])).toBeNull();
  });
  it("sem sobreposição ou o próprio evento não conflita", () => {
    const depois = evento("o", {impulsionamento: {
      inicio: "2026-12-21T00:00:00Z", fim: "2026-12-22T00:00:00Z", porUid: "a", atualizadoEm: "",
    }});
    expect(conflitoRegiao(novo, [depois])).toBeNull();
    expect(conflitoRegiao(novo, [evento("n")])).toBeNull();
  });
});

describe("validarImpulsionamento", () => {
  const ok = {inicio: "2026-12-20T16:00:00Z", fim: "2026-12-21T04:00:00Z"};
  it("válido", () => {
    expect(validarImpulsionamento(ok, evento("a"), agora)).toBeNull();
  });
  it("fim ≤ início, fim depois do término, cancelado, encerrado, sigilo", () => {
    expect(validarImpulsionamento({inicio: ok.fim, fim: ok.inicio}, evento("a"), agora))
      .toMatch(/depois do início/);
    expect(validarImpulsionamento({...ok, fim: "2026-12-21T06:00:00Z"}, evento("a"), agora))
      .toMatch(/término/);
    expect(validarImpulsionamento(ok, evento("a", {cancelada: true}), agora)).toMatch(/cancelado/);
    expect(validarImpulsionamento(ok, evento("a"), new Date("2026-12-22T00:00:00Z")))
      .toMatch(/encerrou/);
    expect(validarImpulsionamento(ok, evento("a", {participacao: "so_membros"}), agora))
      .toMatch(/sigilo/);
    expect(validarImpulsionamento({inicio: "x", fim: "y"}, evento("a"), agora)).toMatch(/inválid/);
  });
});
