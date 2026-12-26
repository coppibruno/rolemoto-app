import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/app", () => ({ App: {} }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true } }));

const ORIGEM = "https://www.rolemoto.com.br";
const LINK = `${ORIGEM}/r/abc`;
let assign: ReturnType<typeof vi.fn>;
let guardado: Map<string, string>;

/** Cada carga de página zera os módulos; o sessionStorage continua. */
const carregarPagina = async (caminho: string) => {
  vi.resetModules();
  assign = vi.fn();
  vi.stubGlobal("window", {
    location: { origin: ORIGEM, pathname: caminho, search: "", hash: "", href: ORIGEM + caminho, assign },
  });
  vi.stubGlobal("performance", { getEntriesByType: () => [{ name: ORIGEM + caminho }] });
  return import("./deep-link-nativo");
};

beforeEach(() => {
  vi.useRealTimers();
  guardado = new Map();
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => void guardado.set(k, v),
    removeItem: (k: string) => void guardado.delete(k),
  });
});

describe("link que abre o app fechado", () => {
  it("retoma o destino quando outra navegação cancelou a ida", async () => {
    (await carregarPagina("/")).navegarNoWebView(LINK);
    expect(assign).toHaveBeenCalledWith("/r/abc");

    expect((await carregarPagina("/primeiro-acesso")).retomarDestino()).toBe(true);
    expect(assign).toHaveBeenCalledWith("/r/abc");
  });

  it("ao chegar, esquece o destino e não prende o piloto nele", async () => {
    (await carregarPagina("/")).navegarNoWebView(LINK);
    expect((await carregarPagina("/r/abc")).retomarDestino()).toBe(false);
    expect((await carregarPagina("/")).retomarDestino()).toBe(false);
  });

  it("navega uma vez só quando o mesmo link chega repetido", async () => {
    const mod = await carregarPagina("/");
    mod.navegarNoWebView(LINK);
    mod.navegarNoWebView(LINK);
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it("desiste depois de três tentativas ou de 30 segundos", async () => {
    (await carregarPagina("/")).navegarNoWebView(LINK);
    expect((await carregarPagina("/x")).retomarDestino()).toBe(true);
    expect((await carregarPagina("/x")).retomarDestino()).toBe(true);
    expect((await carregarPagina("/x")).retomarDestino()).toBe(false);

    (await carregarPagina("/")).navegarNoWebView(LINK);
    const agora = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(agora + 31_000);
    expect((await carregarPagina("/x")).retomarDestino()).toBe(false);
    vi.restoreAllMocks();
  });
});
