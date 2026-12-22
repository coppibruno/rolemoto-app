import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  destinoBotaoMapa,
  gravarFechado,
  lerFechado,
  mostrarBotaoMapa,
} from "./botao-mapa";

describe("mostrarBotaoMapa", () => {
  it.each([
    "/", "/explorar", "/perfil", "/meus-roles", "/roles/abc", "/eventos/1", "/locais", "/servicos",
    "/mensagens", "/marketplace", "/marketplace/mensagens", "/notificacoes", "/locais/1/ofertas",
  ])("aparece em %s", (p) => {
    expect(mostrarBotaoMapa(p, false)).toBe(true);
  });

  it.each([
    "/mapa", "/criar-role", "/criar-role/passo", "/criar-evento", "/criar-local", "/criar-servico",
    "/roles/abc/editar", "/eventos/1/editar", "/locais/1/editar", "/gravar-role", "/telemetria",
    "/telemetria/x", "/locais/1/ofertas/nova", "/locais/1/ofertas/o1", "/mensagens/c1", "/marketplace/mensagens/c1", "/stories", "/stories/u1",
    "/roles/abc/ao-vivo", "/eventos/1/convidar", "/roles/abc/ao-vivo/comboio",
  ])("some em %s", (p) => {
    expect(mostrarBotaoMapa(p, false)).toBe(false);
  });

  it("some com ?stories=1 e sem pathname", () => {
    expect(mostrarBotaoMapa("/locais/1", true)).toBe(false);
    expect(mostrarBotaoMapa(null, false)).toBe(false);
  });
});

describe("destinoBotaoMapa", () => {
  it("no Explorar leva aba e raio", () => {
    expect(destinoBotaoMapa("/explorar", { aba: "eventos", raioKm: 50 })).toBe("/mapa?raio=50");
  });
  it("sem raio, só /mapa", () => {
    expect(destinoBotaoMapa("/explorar", { aba: "roles", raioKm: null })).toBe("/mapa");
  });
  it("fora do Explorar, mapa padrão", () => {
    expect(destinoBotaoMapa("/perfil", { aba: "roles", raioKm: 25 })).toBe("/mapa");
    expect(destinoBotaoMapa("/explorar", null)).toBe("/mapa");
  });
});

describe("fechado na sessão", () => {
  beforeEach(() => {
    const dados = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => dados.get(k) ?? null,
      setItem: (k: string, v: string) => void dados.set(k, v),
    });
  });
  it("lembra até a sessão acabar", () => {
    expect(lerFechado()).toBe(false);
    gravarFechado();
    expect(lerFechado()).toBe(true);
  });
});
