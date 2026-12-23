import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PontoGps } from "./calcular-metricas";

const nativo = vi.hoisted(() => ({
  start: vi.fn(async (..._args: unknown[]) => undefined),
  stop: vi.fn(async () => undefined),
  suportaPausa: vi.fn(async () => true),
  pontos: [] as unknown[],
  guardado: new Map<string, string>(),
}));

vi.mock("@capgo/background-geolocation", () => ({
  BackgroundGeolocation: {
    start: nativo.start,
    stop: nativo.stop,
    checkPermissions: async () => ({
      location: "granted",
      backgroundLocation: "granted",
      notification: "granted",
    }),
  },
}));
vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => "android" } }));
vi.mock("@capacitor/preferences", () => ({
  Preferences: {
    get: async ({ key }: { key: string }) => ({ value: nativo.guardado.get(key) ?? null }),
    set: async ({ key, value }: { key: string; value: string }) => {
      nativo.guardado.set(key, value);
    },
    remove: async ({ key }: { key: string }) => {
      nativo.guardado.delete(key);
    },
  },
}));
vi.mock("@/lib/firebase", () => ({
  auth: { currentUser: { uid: "u1", getIdToken: async () => "token" } },
  functionsApiUrl: "https://api.teste",
}));
vi.mock("./cache-conquistas", () => ({
  atualizarCacheConquistas: () => new Promise(() => undefined),
  lerCacheConquistas: async () => [],
}));
vi.mock("./telemetria-buffer", () => ({
  telemetriaBuffer: {
    iniciar: async () => undefined,
    garantir: async () => undefined,
    parar: async () => undefined,
    limpar: async () => undefined,
    pausar: async () => undefined,
    retomar: async () => undefined,
    encerrarNotificacao: async () => undefined,
    economiaAfetaGps: async () => false,
    suportaPausa: nativo.suportaPausa,
    pausaPendente: async () => ({ pausa: false }),
    paradaPendente: async () => ({ parada: false }),
    limparPausaPendente: async () => undefined,
    limparParadaPendente: async () => undefined,
    listar: async () => nativo.pontos,
  },
}));

const INICIO = Date.parse("2026-12-23T12:00:00Z");

/** Trajeto reto a ~72 km/h, um ponto a cada 2 s, como o arquivo do Android. */
const trajeto = (n: number): PontoGps[] =>
  Array.from({ length: n }, (_, i) => ({
    lat: -26.9 + i * 0.00036,
    lng: -49.06,
    t: INICIO + i * 2000,
    speed: 20,
    accuracy: 5,
    provider: "gps",
  }));

const abrirGravacao = async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ id: "s1", token: "t", iniciadoEm: "2026-12-23T12:00:00Z" })),
  );
  const { nativeAdapter } = await import("./telemetria-gps.native");
  await nativeAdapter.start();
  nativo.pontos = trajeto(300);
  // Sinal que conecta e não responde.
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));
  return nativeAdapter;
};

describe("SPEC 095 PF2 e PF3", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({ now: INICIO });
    nativo.guardado.clear();
    nativo.pontos = [];
    nativo.start.mockClear();
    nativo.suportaPausa.mockImplementation(async () => true);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("sem resposta do servidor, finaliza em 5 s com o trajeto do celular", async () => {
    const gps = await abrirGravacao();
    let fim: Awaited<ReturnType<typeof gps.stop>> | null = null;
    void gps.stop().then((r) => {
      fim = r;
    });
    await vi.advanceTimersByTimeAsync(5_100);
    expect(fim).not.toBeNull();
    const { dados } = fim as unknown as Awaited<ReturnType<typeof gps.stop>>;
    expect(dados.distanciaKm).toBeGreaterThan(11);
    expect(dados.velocidadeMaxKmh).toBeCloseTo(72, 0);
    expect(dados.tracado?.length ?? 0).toBeGreaterThan(0);
    expect(await gps.getResumoPendente()).not.toBeNull();
  });

  it("pausar também não espera mais de 5 s", async () => {
    const gps = await abrirGravacao();
    let pausou = false;
    void gps.pausar?.().then(() => {
      pausou = true;
    });
    await vi.advanceTimersByTimeAsync(5_100);
    expect(pausou).toBe(true);
  });

  it("envia a cada 12 s; app sem o arquivo nativo novo continua em 2 s", async () => {
    await abrirGravacao();
    expect(nativo.start.mock.calls[0]?.[0]).toMatchObject({ minIntervalMs: 12_000 });

    vi.resetModules();
    nativo.guardado.clear();
    nativo.start.mockClear();
    nativo.suportaPausa.mockImplementation(async () => false);
    await abrirGravacao();
    expect(nativo.start.mock.calls[0]?.[0]).toMatchObject({ minIntervalMs: 2_000 });
  });
});
