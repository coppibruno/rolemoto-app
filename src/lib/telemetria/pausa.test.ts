import { describe, expect, it } from "vitest";
import { estadoCalculoInicial, processarPontos, type PontoGps } from "./calcular-metricas";
import {
  LIMITE_GRAVACAO_MS,
  concatenarTracados,
  juntarSegmentosParaMapa,
  estadoPausaInicial,
  formatarPausado,
  formatarPausadoHa,
  gravacaoExpirou,
  pausar,
  pausasParaPost,
  processarComPausas,
  retomar,
  segmentoDoInstante,
  separarSegmentos,
  tempoAtivoAteAgoraMs,
  tempoAtivoSegundos,
  tempoPausadoSegundos,
  trechoCortadoPorPausa,
} from "./pausa";
import { decodificarPolyline, gerarTracado } from "./tracado";

const T0 = Date.parse("2026-12-15T10:00:00.000Z");
const MIN = 60_000;

const estadoBase = () => ({ ...estadoCalculoInicial(), ...estadoPausaInicial() });

/** Reta para o norte a ~36 km/h, um ponto a cada 2 s. */
const reta = (inicioMs: number, n: number, lat0: number, lng0 = -49): PontoGps[] =>
  Array.from({ length: n }, (_, i) => ({
    lat: lat0 + i * 0.00018,
    lng: lng0,
    t: inicioMs + i * 2000,
    speed: 10,
    accuracy: 5,
  }));

describe("pausar / retomar", () => {
  it("pausar abre a pausa, zera ultimo e paradoDesde", () => {
    const e = { ...estadoBase(), ultimo: { lat: -27, lng: -49, t: T0 }, paradoDesde: T0 };
    const p = pausar(e, T0 + MIN, { lat: -27.1, lng: -49.1 });
    expect(p.pausadoEm).toBe(T0 + MIN);
    expect(p.pausas).toEqual([{ inicio: T0 + MIN, fim: null, lat: -27.1, lng: -49.1 }]);
    expect(p.ultimo).toBeNull();
    expect(p.paradoDesde).toBeNull();
  });

  it("pausar de novo não abre outra pausa", () => {
    const p = pausar(estadoBase(), T0, { lat: 1, lng: 2 });
    expect(pausar(p, T0 + MIN, null)).toBe(p);
  });

  it("sem posição usa o último ponto", () => {
    const e = { ...estadoBase(), ultimo: { lat: -27, lng: -49, t: T0 } };
    expect(pausar(e, T0, null).pausas[0]).toMatchObject({ lat: -27, lng: -49 });
  });

  it("retomar fecha a pausa, soma o tempo e abre o próximo segmento", () => {
    const p = pausar(estadoBase(), T0, { lat: 1, lng: 2 });
    const r = retomar(p, T0 + 30 * MIN);
    expect(r.pausadoEm).toBeNull();
    expect(r.tempoPausadoMs).toBe(30 * MIN);
    expect(r.pausas[0].fim).toBe(T0 + 30 * MIN);
    expect(r.segmentoAtual).toBe(1);
    expect(retomar(r, T0 + 40 * MIN)).toBe(r);
  });
});

describe("tempo ativo", () => {
  const ini = new Date(T0).toISOString();
  const fim = new Date(T0 + 120 * MIN).toISOString();

  it("relógio menos as pausas", () => {
    const pausas = [{ inicio: T0 + 10 * MIN, fim: T0 + 40 * MIN, lat: 0, lng: 0 }];
    expect(tempoAtivoSegundos(ini, fim, pausas)).toBe(90 * 60);
    expect(tempoPausadoSegundos(fim, pausas)).toBe(30 * 60);
  });

  it("pausa aberta no stop conta até o encerramento", () => {
    const pausas = [{ inicio: T0 + 100 * MIN, fim: null, lat: 0, lng: 0 }];
    expect(tempoAtivoSegundos(ini, fim, pausas)).toBe(100 * 60);
    expect(tempoPausadoSegundos(fim, pausas)).toBe(20 * 60);
  });

  it("cronômetro congela na pausa", () => {
    const estado = { pausadoEm: T0 + 10 * MIN, tempoPausadoMs: 5 * MIN };
    expect(tempoAtivoAteAgoraMs(T0, estado, T0 + 60 * MIN)).toBe(5 * MIN);
    expect(tempoAtivoAteAgoraMs(T0, { pausadoEm: null, tempoPausadoMs: 5 * MIN }, T0 + 60 * MIN)).toBe(55 * MIN);
  });
});

describe("segmentos", () => {
  const pausas = [
    { inicio: T0 + 10 * MIN, fim: T0 + 20 * MIN, lat: 0, lng: 0 },
    { inicio: T0 + 30 * MIN, fim: T0 + 31 * MIN, lat: 0, lng: 0 },
  ];

  it("segmento do instante; dentro da pausa é null", () => {
    expect(segmentoDoInstante(T0, pausas)).toBe(0);
    expect(segmentoDoInstante(T0 + 15 * MIN, pausas)).toBeNull();
    expect(segmentoDoInstante(T0 + 25 * MIN, pausas)).toBe(1);
    expect(segmentoDoInstante(T0 + 40 * MIN, pausas)).toBe(2);
  });

  it("agrupa por segmento e descarta segmento vazio", () => {
    const pontos = [
      { lat: 0, lng: 0, t: T0 },
      { lat: 0, lng: 0, t: T0 + 15 * MIN },
      { lat: 0, lng: 0, t: T0 + 40 * MIN },
    ];
    const segs = separarSegmentos(pontos, pausas);
    expect(segs).toHaveLength(2);
    expect(segs[0][0].t).toBe(T0);
    expect(segs[1][0].t).toBe(T0 + 40 * MIN);
  });

  it("sem pausas é um segmento só", () => {
    expect(separarSegmentos([{ lat: 0, lng: 0, t: T0 }], [])).toHaveLength(1);
    expect(separarSegmentos([], [])).toHaveLength(0);
  });

  it("retomada em outro lugar não soma a distância entre os segmentos", () => {
    const antes = reta(T0, 30, -27);
    // Balsa: retoma 50 km ao norte.
    const depois = reta(T0 + 60 * MIN, 30, -26.55);
    const pausasBalsa = [{ inicio: T0 + 5 * MIN, fim: T0 + 59 * MIN, lat: 0, lng: 0 }];
    const comPausa = processarComPausas([...antes, ...depois], pausasBalsa);
    const soma = processarPontos(antes).distanciaKm + processarPontos(depois).distanciaKm;
    expect(comPausa.distanciaKm).toBeCloseTo(soma, 6);
    expect(comPausa.distanciaKm).toBeLessThan(5);
    expect(comPausa.primeiro?.t).toBe(T0);
    expect(comPausa.ultimo?.t).toBe(depois[depois.length - 1].t);
  });
});

describe("concatenarTracados", () => {
  it("junta os segmentos no tracado legado", () => {
    const a = gerarTracado(reta(T0, 20, -27));
    const b = gerarTracado(reta(T0 + 60 * MIN, 20, -26.5));
    const junto = concatenarTracados([
      { tracado: a.polyline, velocidades: a.velocidades },
      { tracado: b.polyline, velocidades: b.velocidades },
    ]);
    const n = decodificarPolyline(a.polyline).length + decodificarPolyline(b.polyline).length;
    expect(decodificarPolyline(junto.polyline)).toHaveLength(n);
  });

  it("sem segmento com 2 pontos fica vazio", () => {
    expect(concatenarTracados([])).toEqual({ polyline: "", velocidades: "" });
  });
});

describe("trechoCortadoPorPausa", () => {
  const amostra = {
    conquistaId: "t1",
    pontosA: [{ lat: 0, lng: 0, t: T0 }],
    pontosB: [{ lat: 0, lng: 0, t: T0 + 30 * MIN }],
  };

  it("pausa dentro da janela corta", () => {
    expect(trechoCortadoPorPausa(amostra, [{ inicio: T0 + 10 * MIN, fim: T0 + 12 * MIN }])).toBe(true);
  });

  it("pausa fora da janela não corta", () => {
    expect(trechoCortadoPorPausa(amostra, [{ inicio: T0 + 40 * MIN, fim: T0 + 50 * MIN }])).toBe(false);
    expect(trechoCortadoPorPausa(amostra, [])).toBe(false);
  });
});

describe("limites e formato", () => {
  it("gravação expira depois de 7 dias", () => {
    expect(gravacaoExpirou(T0, T0 + LIMITE_GRAVACAO_MS)).toBe(false);
    expect(gravacaoExpirou(new Date(T0).toISOString(), T0 + LIMITE_GRAVACAO_MS + 1)).toBe(true);
  });

  it("pausas para o POST em ISO, fechando a aberta", () => {
    const r = pausasParaPost([{ inicio: T0, fim: null, lat: 1, lng: 2 }], T0 + MIN);
    expect(r).toEqual([
      { inicioEm: new Date(T0).toISOString(), fimEm: new Date(T0 + MIN).toISOString(), lat: 1, lng: 2 },
    ]);
  });

  it("formata o pausado", () => {
    expect(formatarPausado((14 * 60 + 10) * 60, 3)).toBe("14h 10min (3 pausas)");
    expect(formatarPausado(5 * 60, 1)).toBe("5min (1 pausa)");
    expect(formatarPausadoHa(T0, T0 + 80 * MIN)).toBe("Pausado há 1h20");
    expect(formatarPausadoHa(T0, T0 + 7 * MIN)).toBe("Pausado há 7min");
  });
});

describe("juntarSegmentosParaMapa", () => {
  it("marca a aresta entre os segmentos como corte", () => {
    const a = gerarTracado(reta(T0, 20, -27));
    const b = gerarTracado(reta(T0 + 60 * MIN, 20, -26.5));
    const na = decodificarPolyline(a.polyline).length;
    const r = juntarSegmentosParaMapa([
      { tracado: a.polyline, velocidades: a.velocidades },
      { tracado: b.polyline, velocidades: b.velocidades },
    ]);
    expect(r.cortes).toEqual([na - 1]);
    expect(r.velocidades).toHaveLength(r.trajeto.length);
  });
});
