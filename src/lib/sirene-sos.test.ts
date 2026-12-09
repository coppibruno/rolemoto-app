import { beforeEach, describe, expect, it, vi } from "vitest";

const cap = vi.hoisted(() => ({
  nativo: true,
  plataforma: "android",
  plugin: true,
  criarCanal: vi.fn(),
  estado: vi.fn(),
  testar: vi.fn(),
  abrirAjustesCanal: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => cap.nativo,
    getPlatform: () => cap.plataforma,
    isPluginAvailable: () => cap.plugin,
  },
  registerPlugin: () => ({
    criarCanal: cap.criarCanal,
    estado: cap.estado,
    testar: cap.testar,
    abrirAjustesCanal: cap.abrirAjustesCanal,
  }),
}));

const carregar = async () => {
  vi.resetModules();
  return import("./sirene-sos");
};

beforeEach(() => {
  cap.nativo = true;
  cap.plataforma = "android";
  cap.plugin = true;
  cap.criarCanal.mockReset().mockResolvedValue({ canalCriado: true });
  cap.estado.mockReset().mockResolvedValue({ canalCriado: true, ignoraNaoPerturbe: true, notificacoesAtivas: true });
  cap.testar.mockReset().mockResolvedValue(undefined);
  cap.abrirAjustesCanal.mockReset().mockResolvedValue(undefined);
});

describe("sirene-sos (SPEC 079)", () => {
  it("SIR4: app novo prepara o canal → sirene true, e só cria uma vez", async () => {
    const m = await carregar();
    expect(await m.prepararSirene()).toBe(true);
    expect(await m.prepararSirene()).toBe(true);
    expect(cap.criarCanal).toHaveBeenCalledTimes(1);
  });

  it("SIR4: web ou build sem o plugin → false (servidor segue no canal sos)", async () => {
    cap.nativo = false;
    expect(await (await carregar()).prepararSirene()).toBe(false);
    cap.nativo = true;
    cap.plugin = false;
    expect(await (await carregar()).prepararSirene()).toBe(false);
    expect(cap.criarCanal).not.toHaveBeenCalled();
  });

  it("falha ao criar o canal → false, sem lançar", async () => {
    cap.criarCanal.mockRejectedValue(new Error("x"));
    expect(await (await carregar()).prepararSirene()).toBe(false);
  });

  it("SIR8: estado reflete o Não Perturbe real do plugin", async () => {
    const m = await carregar();
    expect((await m.estadoSirene())?.ignoraNaoPerturbe).toBe(true);
    cap.estado.mockResolvedValue({ canalCriado: true, ignoraNaoPerturbe: false, notificacoesAtivas: true });
    expect((await m.estadoSirene())?.ignoraNaoPerturbe).toBe(false);
  });

  it("testar usa o plugin e informa falha", async () => {
    const m = await carregar();
    expect(await m.testarSirene()).toBe(true);
    cap.testar.mockRejectedValue(new Error("x"));
    expect(await m.testarSirene()).toBe(false);
  });

  it("ajustes do canal só no Android", async () => {
    const m = await carregar();
    expect(await m.abrirAjustesSirene()).toBe(true);
    cap.plataforma = "ios";
    expect(await m.abrirAjustesSirene()).toBe(false);
    expect(cap.abrirAjustesCanal).toHaveBeenCalledTimes(1);
  });
});
