import { afterEach, describe, expect, it, vi } from "vitest";
import { MSG_GPS_NEGADO, MSG_GPS_OUTRO, MSG_GPS_TIMEOUT, mensagemErroGps, obterPosicao } from "./gps";

describe("mensagemErroGps", () => {
  it("separa timeout, permissão negada e outros", () => {
    expect(mensagemErroGps({ code: 3 })).toBe(MSG_GPS_TIMEOUT);
    expect(mensagemErroGps({ code: 1 })).toBe(MSG_GPS_NEGADO);
    expect(mensagemErroGps({ code: 2 })).toBe(MSG_GPS_OUTRO);
    expect(mensagemErroGps(new Error("x"))).toBe(MSG_GPS_OUTRO);
  });
});

describe("obterPosicao", () => {
  const simular = (respostas: Array<{ code: number } | "ok">) => {
    const usadas: PositionOptions[] = [];
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (ok: (p: unknown) => void, falha: (e: unknown) => void, op: PositionOptions) => {
          usadas.push(op);
          const r = respostas[usadas.length - 1];
          if (r === "ok") ok({ coords: { latitude: -26.9, longitude: -49 } });
          else falha(r);
        },
      },
    });
    return usadas;
  };
  afterEach(() => vi.unstubAllGlobals());

  it("sinal demorou: tenta de novo com o GPS preciso", async () => {
    const usadas = simular([{ code: 3 }, "ok"]);
    expect((await obterPosicao()).coords.latitude).toBe(-26.9);
    expect(usadas.map((o) => o.enableHighAccuracy)).toEqual([false, true]);
  });

  it("permissão negada: não insiste", async () => {
    const usadas = simular([{ code: 1 }, "ok"]);
    await expect(obterPosicao()).rejects.toEqual({ code: 1 });
    expect(usadas).toHaveLength(1);
  });
});
