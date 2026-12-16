import {describe, expect, it} from "vitest";
import {
  parseAmostrasConquista,
  parseFotosTelemetria,
  validarBodyRoleTelemetria,
  validarPatchTelemetria,
} from "./role-telemetria";
import {codificarPolyline, codificarVelocidades} from "./tracado";

const ponto = (t: number) => ({lat: -28.4, lng: -49.5, t, speed: 10, accuracy: 5});

describe("parseAmostrasConquista", () => {
  it("corta em 6 amostras e 120 pontos", () => {
    const amostras = Array.from({length: 8}, (_, i) => ({
      conquistaId: `c${i}`,
      pontos: Array.from({length: 150}, (_, t) => ponto(t)),
    }));
    const lidas = parseAmostrasConquista(amostras);
    expect(lidas).toHaveLength(6);
    expect(lidas.every((a) => a.pontos.length === 120)).toBe(true);
  });

  it("provider longo vira null; speed e accuracy fora de tipo viram null", () => {
    const [amostra] = parseAmostrasConquista([{
      conquistaId: "x",
      pontos: [
        {...ponto(1), provider: "gps"},
        {...ponto(2), provider: "p".repeat(17), speed: "rápido", accuracy: {}},
      ],
    }]);
    expect(amostra.pontos[0].provider).toBe("gps");
    expect(amostra.pontos[1]).toMatchObject({provider: null, speed: null, accuracy: null});
  });

  it("ignora amostra que não é objeto e ponto sem t numérico", () => {
    const lidas = parseAmostrasConquista([
      null,
      "x",
      {conquistaId: "", pontos: []},
      {conquistaId: "ok", pontos: [{lat: 1, lng: 1, t: "agora"}, ponto(3)]},
    ]);
    expect(lidas).toEqual([{conquistaId: "ok", pontos: [{...ponto(3), provider: null}]}]);
  });

  it("valor que não é lista vira []", () => {
    expect(parseAmostrasConquista(undefined)).toEqual([]);
    expect(parseAmostrasConquista({conquistaId: "x"})).toEqual([]);
  });
});

const urlFoto = (caminho: string): string =>
  `https://firebasestorage.googleapis.com/v0/b/bucket/o/${encodeURIComponent(caminho)}?alt=media`;

describe("parseFotosTelemetria", () => {
  it("aceita até 4 fotos de telemetria/{uid}/", () => {
    const fotos = [1, 2, 3, 4].map((n) => urlFoto(`telemetria/eu/${n}.jpg`));
    expect(parseFotosTelemetria(fotos, "eu")).toEqual({ok: true, fotosUrls: fotos});
    expect(parseFotosTelemetria([], "eu")).toEqual({ok: true, fotosUrls: []});
  });

  it("a quinta foto responde erro", () => {
    const fotos = [1, 2, 3, 4, 5].map((n) => urlFoto(`telemetria/eu/${n}.jpg`));
    expect(parseFotosTelemetria(fotos, "eu").ok).toBe(false);
  });

  it("recusa pasta de outro uid, outra pasta e não-lista", () => {
    expect(parseFotosTelemetria([urlFoto("telemetria/outro/1.jpg")], "eu").ok).toBe(false);
    expect(parseFotosTelemetria([urlFoto("posts/eu/1.jpg")], "eu").ok).toBe(false);
    expect(parseFotosTelemetria("x", "eu").ok).toBe(false);
  });
});

describe("validarPatchTelemetria", () => {
  const foto = urlFoto("telemetria/eu/a.webp");

  it("aceita publica, fotosUrls ou os dois juntos", () => {
    expect(validarPatchTelemetria({publica: true}, "eu")).toEqual({ok: true, dados: {publica: true}});
    expect(validarPatchTelemetria({fotosUrls: [foto]}, "eu"))
      .toEqual({ok: true, dados: {fotosUrls: [foto]}});
    expect(validarPatchTelemetria({publica: false, fotosUrls: []}, "eu"))
      .toEqual({ok: true, dados: {publica: false, fotosUrls: []}});
  });

  it("outra chave ou body vazio responde erro", () => {
    expect(validarPatchTelemetria({titulo: "x"}, "eu").ok).toBe(false);
    expect(validarPatchTelemetria({publica: true, titulo: "x"}, "eu").ok).toBe(false);
    expect(validarPatchTelemetria({}, "eu").ok).toBe(false);
  });
});

const bodyBase = (): Record<string, unknown> => {
  const iniciadoEm = "2026-11-16T12:00:00.000Z";
  const encerradoEm = "2026-11-16T13:00:00.000Z";
  return {
    velocidadeMaxKmh: 80,
    velocidadeMediaKmh: 40,
    distanciaKm: 12.5,
    tempoSegundos: 3600,
    tempoMovimentoSegundos: 3000,
    iniciadoEm,
    encerradoEm,
    pontoInicio: {lat: -27.6, lng: -48.5, nome: "A", endereco: ""},
    pontoFim: {lat: -27.7, lng: -48.6, nome: "B", endereco: ""},
    publica: true,
  };
};

describe("validarBodyRoleTelemetria — tracadoVelocidades", () => {
  it("aceita ausente ou vazio (passeio antigo)", () => {
    const semCampo = validarBodyRoleTelemetria(bodyBase(), "eu");
    expect(semCampo.ok).toBe(true);
    if (semCampo.ok) {
      expect(semCampo.dados.tracadoVelocidades).toBe("");
    }

    const vazio = validarBodyRoleTelemetria({...bodyBase(), tracadoVelocidades: ""}, "eu");
    expect(vazio.ok).toBe(true);
    if (vazio.ok) {
      expect(vazio.dados.tracadoVelocidades).toBe("");
    }
  });

  it("aceita velocidades alinhadas ao polyline", () => {
    const pontos = [
      {lat: -27.6, lng: -48.5},
      {lat: -27.61, lng: -48.5},
      {lat: -27.62, lng: -48.51},
    ];
    const tracado = codificarPolyline(pontos);
    const tracadoVelocidades = codificarVelocidades([20, 45.5, 60]);
    const ok = validarBodyRoleTelemetria(
      {...bodyBase(), tracado, tracadoVelocidades},
      "eu",
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.dados.tracado).toBe(tracado);
      expect(ok.dados.tracadoVelocidades).toBe(tracadoVelocidades);
    }
  });

  it("recusa quantidade diferente do polyline", () => {
    const pontos = [
      {lat: -27.6, lng: -48.5},
      {lat: -27.61, lng: -48.5},
    ];
    const resultado = validarBodyRoleTelemetria(
      {
        ...bodyBase(),
        tracado: codificarPolyline(pontos),
        tracadoVelocidades: codificarVelocidades([30]),
      },
      "eu",
    );
    expect(resultado).toEqual({ok: false, erro: "tracadoVelocidades inválido"});
  });
});

describe("validarBodyRoleTelemetria — pausas (SPEC 088)", () => {
  const H = 3600;
  const iso = (base: string, horas: number) =>
    new Date(Date.parse(base) + horas * H * 1000).toISOString();
  const INICIO = "2026-12-10T08:00:00.000Z";

  /** 3 dias de relógio: 10 h ativas e 62 h pausadas em 2 pausas. */
  const viagem = (): Record<string, unknown> => ({
    ...bodyBase(),
    iniciadoEm: INICIO,
    encerradoEm: iso(INICIO, 72),
    tempoSegundos: 10 * H,
    tempoMovimentoSegundos: 9 * H,
    tempoPausadoSegundos: 62 * H,
    distanciaKm: 2500,
    pausas: [
      {inicioEm: iso(INICIO, 4), fimEm: iso(INICIO, 30), lat: -27.6, lng: -48.5},
      {inicioEm: iso(INICIO, 33), fimEm: iso(INICIO, 69), lat: -28, lng: -49},
    ],
    tracados: [
      {tracado: codificarPolyline([{lat: -27.6, lng: -48.5}, {lat: -27.7, lng: -48.5}]), velocidades: ""},
      {tracado: codificarPolyline([{lat: -28, lng: -49}, {lat: -28.1, lng: -49}]), velocidades: ""},
    ],
  });

  it("3 dias com pausas válidas passa e guarda os campos", () => {
    const r = validarBodyRoleTelemetria(viagem(), "eu");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.dados.tempoPausadoSegundos).toBe(62 * H);
      expect(r.dados.pausas).toHaveLength(2);
      expect(r.dados.tracados).toHaveLength(2);
      expect(r.dados.distanciaKm).toBe(2500);
    }
  });

  it("8 dias é recusado", () => {
    const r = validarBodyRoleTelemetria(
      {...viagem(), encerradoEm: iso(INICIO, 8 * 24), tempoPausadoSegundos: (8 * 24 - 10) * H},
      "eu",
    );
    expect(r).toEqual({ok: false, erro: "duração máxima é 7 dias"});
  });

  it("invariante de tempo quebrada é recusada", () => {
    const r = validarBodyRoleTelemetria({...viagem(), tempoPausadoSegundos: 10 * H}, "eu");
    expect(r).toEqual({ok: false, erro: "tempo pausado não fecha com a duração"});
  });

  it("pausas fora de ordem ou fora da gravação são recusadas", () => {
    const fora = viagem();
    fora.pausas = [{inicioEm: iso(INICIO, 70), fimEm: iso(INICIO, 80), lat: 0, lng: 0}];
    expect(validarBodyRoleTelemetria(fora, "eu")).toEqual({ok: false, erro: "pausas inválidas"});
    const invertida = viagem();
    invertida.pausas = [...(invertida.pausas as unknown[])].reverse();
    expect(validarBodyRoleTelemetria(invertida, "eu")).toEqual({ok: false, erro: "pausas inválidas"});
  });

  it("tracados com caractere inválido são recusados", () => {
    const r = validarBodyRoleTelemetria({...viagem(), tracados: [{tracado: "ç", velocidades: ""}]}, "eu");
    expect(r).toEqual({ok: false, erro: "tracados inválidos"});
  });

  it("app antigo (sem os campos novos) segue igual", () => {
    const r = validarBodyRoleTelemetria(bodyBase(), "eu");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.dados).not.toHaveProperty("pausas");
      expect(r.dados).not.toHaveProperty("tracados");
      expect(r.dados).not.toHaveProperty("tempoPausadoSegundos");
    }
  });
});
