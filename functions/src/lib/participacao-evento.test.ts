import {describe, expect, it} from "vitest";
import {
  ERRO_CLUBE_SEM_LIDER,
  ERRO_FECHADO_SEM_CLUBE,
  ERRO_MODO_PEDE_CLUBE,
  acaoDeEntrada,
  aprovadorDoEvento,
  eventoReservado,
  ocultarEvento,
  validarModoComClube,
  type ContextoLeitor,
} from "./participacao-evento";
import type {ParticipacaoEvento} from "../types/evento";

const evento = (participacao: ParticipacaoEvento, motoclubeId: string | null = "rrc") => ({
  participacao,
  motoclubeId,
  criadorId: "criador",
});

const leitor = (parcial: Partial<ContextoLeitor> = {}): ContextoLeitor => ({
  uid: "fora",
  clubeDoLeitor: null,
  inscrito: false,
  admin: false,
  liderDoClube: "lider",
  ...parcial,
});

describe("validarModoComClube", () => {
  const clube = {liderId: "lider", semLider: false};
  it("aberto vale com ou sem clube", () => {
    expect(validarModoComClube("aberto", null)).toBeNull();
    expect(validarModoComClube("aberto", clube)).toBeNull();
  });
  it("fechado é só para evento sem clube", () => {
    expect(validarModoComClube("fechado", null)).toBeNull();
    expect(validarModoComClube("fechado", clube)).toBe(ERRO_FECHADO_SEM_CLUBE);
  });
  it("modos de clube pedem clube", () => {
    expect(validarModoComClube("so_membros", null)).toBe(ERRO_MODO_PEDE_CLUBE);
    expect(validarModoComClube("membros_e_pedidos", null)).toBe(ERRO_MODO_PEDE_CLUBE);
  });
  it("membros + pedidos precisa de líder; só membros não", () => {
    const semLider = {liderId: null, semLider: true};
    expect(validarModoComClube("membros_e_pedidos", semLider)).toBe(ERRO_CLUBE_SEM_LIDER);
    expect(validarModoComClube("so_membros", semLider)).toBeNull();
  });
});

describe("acaoDeEntrada", () => {
  it("aberto: todo mundo entra", () => {
    expect(acaoDeEntrada(evento("aberto"), "fora", null)).toBe("entrar");
  });
  it("só membros: membro entra, quem é de fora fica bloqueado", () => {
    expect(acaoDeEntrada(evento("so_membros"), "ana", "rrc")).toBe("entrar");
    expect(acaoDeEntrada(evento("so_membros"), "fora", "outro")).toBe("bloqueado");
  });
  it("membros + pedidos: membro entra, quem é de fora pede", () => {
    expect(acaoDeEntrada(evento("membros_e_pedidos"), "ana", "rrc")).toBe("entrar");
    expect(acaoDeEntrada(evento("membros_e_pedidos"), "fora", null)).toBe("pedir");
  });
  it("fechado: todos pedem, menos quem criou", () => {
    expect(acaoDeEntrada(evento("fechado", null), "fora", null)).toBe("pedir");
    expect(acaoDeEntrada(evento("fechado", null), "criador", null)).toBe("entrar");
  });
});

describe("aprovadorDoEvento", () => {
  it("fechado → criador; membros + pedidos → líder atual; outros → ninguém", () => {
    expect(aprovadorDoEvento(evento("fechado", null), null)).toBe("criador");
    expect(aprovadorDoEvento(evento("membros_e_pedidos"), "lider")).toBe("lider");
    expect(aprovadorDoEvento(evento("so_membros"), "lider")).toBeNull();
    expect(aprovadorDoEvento(evento("aberto"), "lider")).toBeNull();
  });
});

describe("eventoReservado", () => {
  it("aberto nunca esconde", () => {
    expect(eventoReservado(evento("aberto"), leitor())).toBe(false);
  });
  it("quem é de fora não vê; inscrito, admin, criador e líder veem", () => {
    const e = evento("membros_e_pedidos");
    expect(eventoReservado(e, leitor())).toBe(true);
    expect(eventoReservado(e, leitor({inscrito: true}))).toBe(false);
    expect(eventoReservado(e, leitor({admin: true}))).toBe(false);
    expect(eventoReservado(e, leitor({uid: "criador"}))).toBe(false);
    expect(eventoReservado(e, leitor({uid: "lider"}))).toBe(false);
  });
  it("membro do clube vê sem estar inscrito (modos de clube)", () => {
    expect(eventoReservado(evento("so_membros"), leitor({clubeDoLeitor: "rrc"}))).toBe(false);
    expect(eventoReservado(evento("membros_e_pedidos"), leitor({clubeDoLeitor: "rrc"}))).toBe(false);
  });
  it("fechado: ser de algum clube não libera", () => {
    expect(eventoReservado(evento("fechado", null), leitor({clubeDoLeitor: "rrc"}))).toBe(true);
  });
});

describe("ocultarEvento", () => {
  it("mantém o dia e some com horário, fim, local e recados", () => {
    const oculto = ocultarEvento({
      participacao: "so_membros" as const,
      dataHoraAbertura: "2026-12-12T13:00:00.000Z",
      dataHoraEncerramento: "2026-12-12T21:00:00.000Z",
      local: {lat: -26.9, lng: -49.0, nome: "Vila Germânica", endereco: "Blumenau"},
      informacoes: "Portão 2",
    });
    expect(oculto.dataHoraAbertura).toBe("2026-12-12T15:00:00.000Z");
    expect(oculto.dataHoraEncerramento).toBeNull();
    expect(oculto.local).toEqual({lat: 0, lng: 0, nome: "", endereco: "Local liberado para membros"});
    expect(oculto.informacoes).toBe("");
    expect(oculto.horarioOculto).toBe(true);
  });
});
