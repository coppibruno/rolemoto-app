import { describe, expect, it } from "vitest";
import { incorporarBuffer, mesclarComRemoto } from "./aplicar-buffer";
import { estadoCalculoInicial, processarPontos, type PontoGps } from "./calcular-metricas";

const t0 = Date.parse("2026-09-28T12:00:00.000Z");

const ponto = (parcial: Partial<PontoGps> & { t: number }): PontoGps => ({
  lat: -27.6,
  lng: -48.5,
  accuracy: 10,
  speed: 10,
  ...parcial,
});

describe("incorporarBuffer", () => {
  it("mantém o local se o buffer estiver vazio", () => {
    const local = {
      ...estadoCalculoInicial(),
      distanciaKm: 1.2,
      velocidadeMaxKmh: 40,
    };
    expect(incorporarBuffer(local, [])).toEqual(local);
  });

  it("recomputa km a partir dos pontos nativos", () => {
    const pontos: PontoGps[] = [
      ponto({ t: t0, lat: 0, lng: 0, speed: 0 }),
      ponto({ t: t0 + 5000, lat: 0.0003, lng: 0, speed: 8 }),
    ];
    const estado = incorporarBuffer(estadoCalculoInicial(), pontos);
    expect(estado.distanciaKm).toBeGreaterThan(0.02);
    expect(estado.ultimo?.lat).toBe(0.0003);
  });

  it("não zera km se o buffer tiver menos distância que o local", () => {
    const local = {
      ...estadoCalculoInicial(),
      distanciaKm: 12,
      velocidadeMaxKmh: 80,
      tempoMovimentoSegundos: 600,
    };
    const estado = incorporarBuffer(local, [
      ponto({ t: t0, lat: 0, lng: 0 }),
      ponto({ t: t0 + 2000, lat: 0.00001, lng: 0 }),
    ]);
    expect(estado.distanciaKm).toBe(12);
  });
});

describe("mesclarComRemoto", () => {
  it("ignora remoto vazio", () => {
    const local = { ...estadoCalculoInicial(), distanciaKm: 3 };
    expect(mesclarComRemoto(local, estadoCalculoInicial())).toEqual(local);
    expect(mesclarComRemoto(local, null)).toEqual(local);
  });

  it("prefere o lado com mais distância", () => {
    const local = {
      ...estadoCalculoInicial(),
      distanciaKm: 2,
      velocidadeMaxKmh: 30,
      somaVelocidadesKmh: 40,
      quantidadeVelocidades: 2,
    };
    const remoto = {
      ...estadoCalculoInicial(),
      distanciaKm: 5,
      velocidadeMaxKmh: 20,
      somaVelocidadesKmh: 100,
      quantidadeVelocidades: 4,
      tempoMovimentoSegundos: 100,
      ultimo: { lat: 1, lng: 1, t: t0 },
    };
    const mesclado = mesclarComRemoto(local, remoto);
    expect(mesclado.distanciaKm).toBe(5);
    expect(mesclado.velocidadeMaxKmh).toBe(30);
    expect(mesclado.somaVelocidadesKmh).toBe(100);
    expect(mesclado.quantidadeVelocidades).toBe(4);
  });
});

describe("SPEC 095 PF3 — envio a cada 12 s, arquivo a cada 2 s", () => {
  /** Serra: curvas e velocidade variando, um ponto a cada 2 s. */
  const serra: PontoGps[] = [];
  let lat = -26.9;
  let lng = -49.0;
  for (let i = 0; i < 1800; i += 1) {
    const kmh = 70 + 35 * Math.sin(i / 25);
    const passoKm = (kmh / 3600) * 2;
    const rumo = Math.sin(i / 9) * 1.4;
    lat += (passoKm / 111.2) * Math.cos(rumo);
    lng += ((passoKm / 111.2) * Math.sin(rumo)) / Math.cos((lat * Math.PI) / 180);
    serra.push(ponto({ t: t0 + i * 2000, lat, lng, speed: kmh / 3.6 }));
  }
  const fechar = (intervaloEnvio: number) => {
    const enviados = serra.filter((_, i) => i % (intervaloEnvio / 2) === 0);
    const local = incorporarBuffer(processarPontos(enviados), serra);
    return mesclarComRemoto(local, processarPontos(enviados));
  };

  it("distância, máxima e tempo não mudam com 6x menos envios", () => {
    const antes = fechar(2);
    const depois = fechar(12);
    expect(Math.abs(depois.distanciaKm - antes.distanciaKm) / antes.distanciaKm).toBeLessThan(0.01);
    expect(depois.velocidadeMaxKmh).toBeCloseTo(antes.velocidadeMaxKmh, 1);
    expect(depois.tempoMovimentoSegundos).toBe(antes.tempoMovimentoSegundos);
  });
});
