import { beforeEach, describe, expect, it, vi } from "vitest";

const plugin = vi.hoisted(() => ({
  pausaPendente: vi.fn(),
  listar: vi.fn(),
  listarParte: vi.fn(),
  limpar: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  registerPlugin: () => plugin,
}));

import { telemetriaBuffer } from "./telemetria-buffer";

describe("telemetriaBuffer.suportaPausa (SPEC 088)", () => {

  it("build nativo novo responde à sonda: mostra Pausar", async () => {
    plugin.pausaPendente.mockImplementation(() => Promise.resolve({ pausa: false }));
    expect(await telemetriaBuffer.suportaPausa()).toBe(true);
  });

  it("app antigo não tem o método (UNIMPLEMENTED): esconde Pausar", async () => {
    plugin.pausaPendente.mockImplementation(() =>
      Promise.reject(new Error('"pausaPendente" is not implemented on android')),
    );
    expect(await telemetriaBuffer.suportaPausa()).toBe(false);
  });
});

describe("telemetriaBuffer.listar em partes (SPEC 095 PF1)", () => {
  const ponto = (i: number) => ({ lat: -25, lng: -49, t: i, speed: 10, accuracy: 5, provider: "gps" });
  let gravados: ReturnType<typeof ponto>[] = [];
  const POR_PARTE = 2_000;

  beforeEach(async () => {
    vi.clearAllMocks();
    plugin.limpar.mockResolvedValue(undefined);
    plugin.listarParte.mockImplementation(async ({ parte }: { parte: number }) => ({
      pontos: gravados.slice(parte * POR_PARTE, (parte + 1) * POR_PARTE),
      temMais: gravados.length > (parte + 1) * POR_PARTE,
    }));
    await telemetriaBuffer.limpar();
    gravados = Array.from({ length: 30_001 }, (_, i) => ponto(i));
  });

  const tempos = async () => (await telemetriaBuffer.listar()).map((p) => p.t);

  it("30.001 pontos chegam todos, em ordem, no máximo 2.000 por chamada", async () => {
    expect(await tempos()).toEqual(gravados.map((p) => p.t));
    expect(plugin.listarParte).toHaveBeenCalledTimes(16);
    expect(plugin.listar).not.toHaveBeenCalled();
  });

  it("a leitura seguinte só busca a parte aberta e vê os pontos novos", async () => {
    await telemetriaBuffer.listar();
    plugin.listarParte.mockClear();
    gravados.push(ponto(30_001));
    expect((await tempos()).at(-1)).toBe(30_001);
    expect(plugin.listarParte).toHaveBeenCalledTimes(1);
  });

  it("duas leituras ao mesmo tempo não repetem pontos", async () => {
    const [a, b] = await Promise.all([tempos(), tempos()]);
    expect(a).toEqual(gravados.map((p) => p.t));
    expect(b).toEqual(a);
    expect(await tempos()).toEqual(a);
  });

  it("depois de limpar, não devolve pontos da gravação anterior", async () => {
    await telemetriaBuffer.listar();
    await telemetriaBuffer.limpar();
    gravados = [ponto(1)];
    expect(await tempos()).toEqual([1]);
  });

  it("app antigo, sem listarParte, continua lendo tudo de uma vez", async () => {
    plugin.listarParte.mockRejectedValue(new Error("not implemented"));
    plugin.listar.mockResolvedValue({ pontos: gravados });
    expect(await tempos()).toHaveLength(30_001);
  });

  it("parte encerrada que vem vazia não some calada: lê tudo de novo", async () => {
    plugin.listarParte.mockResolvedValue({ pontos: [], temMais: true });
    plugin.listar.mockResolvedValue({ pontos: gravados });
    expect(await tempos()).toHaveLength(30_001);
  });
});
