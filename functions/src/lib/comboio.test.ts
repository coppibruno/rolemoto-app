import {describe, expect, it} from "vitest";
import {
  CONFIG_COMBOIO_PADRAO,
  decidirAlertas,
  distanciasVizinhoMaisProximo,
  estadoPonto,
  fundirPares,
  lerConfigComboio,
  motivoFora,
  parsePosicaoComboio,
  type PontoComboio,
} from "./comboio";

const AGORA = Date.parse("2026-12-05T12:00:00.000Z");
const SEG = 1000;
const config = {...CONFIG_COMBOIO_PADRAO, ativo: true};

// ~1 km de latitude ≈ 0,009°.
const ponto = (
  uid: string,
  lat: number,
  idadeSeg = 0,
  extra: Partial<PontoComboio> = {},
): PontoComboio => ({
  uid,
  lat,
  lng: -49,
  atualizadoEmMs: AGORA - idadeSeg * SEG,
  afastadoDesdeMs: null,
  alertaEnviadoEmMs: null,
  ...extra,
});

describe("lerConfigComboio", () => {
  it("doc ausente cai no padrão com a flag desligada", () => {
    expect(lerConfigComboio(null)).toEqual(CONFIG_COMBOIO_PADRAO);
    expect(CONFIG_COMBOIO_PADRAO).toMatchObject({
      intervaloEnvioSeg: 12,
      semSinalSeg: 120,
      distanciaAfastadoM: 3000,
      semSinalAlertaSeg: 300,
      intervaloAvaliacaoSeg: 60,
    });
  });

  it("aceita os campos válidos e ignora os inválidos", () => {
    const lido = lerConfigComboio({ativo: true, semSinalSeg: 90, distanciaAfastadoM: -1});
    expect(lido.ativo).toBe(true);
    expect(lido.semSinalSeg).toBe(90);
    expect(lido.distanciaAfastadoM).toBe(3000);
  });
});

describe("estadoPonto", () => {
  it("vira sem_sinal depois de 120 s", () => {
    expect(estadoPonto(AGORA - 120 * SEG, AGORA, config)).toBe("ok");
    expect(estadoPonto(AGORA - 121 * SEG, AGORA, config)).toBe("sem_sinal");
  });
});

describe("distanciasVizinhoMaisProximo", () => {
  it("mede até o vizinho mais próximo com sinal, não ao centro", () => {
    const pontos = [ponto("a", -27), ponto("b", -27.009), ponto("c", -27.045)];
    const d = distanciasVizinhoMaisProximo(pontos, AGORA, config);
    expect(d.get("a")).toBeGreaterThan(950);
    expect(d.get("a")).toBeLessThan(1050);
    // c está a ~4 km de b (vizinho mais próximo).
    expect(d.get("c")).toBeGreaterThan(3900);
    expect(d.get("c")).toBeLessThan(4100);
  });

  it("ignora vizinho sem sinal e devolve null sozinho", () => {
    const pontos = [ponto("a", -27), ponto("b", -27.001, 500)];
    const d = distanciasVizinhoMaisProximo(pontos, AGORA, config);
    expect(d.get("a")).toBeNull();
    expect(d.get("b")).not.toBeNull();
  });
});

describe("fundirPares", () => {
  it("funde o par na posição do piloto quando os dois compartilham", () => {
    const pontos = [ponto("piloto", -27), ponto("moch", -27.5), ponto("x", -27.01)];
    const fundidos = fundirPares(pontos, [{pilotoId: "piloto", mochilinhaId: "moch"}]);
    expect(fundidos.map((p) => p.uid)).toEqual(["piloto", "x"]);
    expect(fundidos[0]).toMatchObject({lat: -27, acompanhanteUid: "moch"});
  });

  it("só a mochilinha compartilhando aparece o ponto dela", () => {
    const fundidos = fundirPares(
      [ponto("moch", -27.5)],
      [{pilotoId: "piloto", mochilinhaId: "moch"}],
    );
    expect(fundidos).toEqual([expect.objectContaining({uid: "moch", acompanhanteUid: null})]);
  });
});

describe("decidirAlertas", () => {
  const grupo = () => [ponto("lider", -27), ponto("b", -27.001), ponto("longe", -27.04)];

  it("alerta quem está a 3 km ou mais do vizinho mais próximo, uma vez por episódio", () => {
    const decisoes = decidirAlertas(grupo(), "lider", AGORA, config);
    expect(decisoes).toEqual([
      {uid: "longe", afastadoDesdeMs: AGORA, alertaEnviadoEmMs: AGORA, alertar: "afastado"},
    ]);
    const jaAvisado = grupo().map((p) =>
      p.uid === "longe" ? {...p, afastadoDesdeMs: AGORA - 60 * SEG, alertaEnviadoEmMs: AGORA - 60 * SEG} : p,
    );
    expect(decidirAlertas(jaAvisado, "lider", AGORA, config)).toEqual([]);
  });

  it("SPEC 088: pausado não gera alerta nem serve de vizinho", () => {
    const pausado = grupo().map((p) => (p.uid === "longe" ? {...p, pausado: true} : p));
    expect(decidirAlertas(pausado, "lider", AGORA, config)).toEqual([]);
  });

  it("volta ao grupo encerra o episódio (pode avisar de novo depois)", () => {
    const voltou = [
      ponto("lider", -27),
      ponto("b", -27.001, 0, {afastadoDesdeMs: AGORA - 120 * SEG, alertaEnviadoEmMs: AGORA - 120 * SEG}),
    ];
    expect(decidirAlertas(voltou, "lider", AGORA, config)).toEqual([
      {uid: "b", afastadoDesdeMs: null, alertaEnviadoEmMs: null, alertar: null},
    ]);
  });

  it("sem sinal há 5 min gera alerta; o líder nunca gera", () => {
    const pontos = [ponto("lider", -27, 600), ponto("b", -27.001), ponto("mudo", -27.002, 301)];
    const decisoes = decidirAlertas(pontos, "lider", AGORA, config);
    expect(decisoes.map((d) => [d.uid, d.alertar])).toEqual([["mudo", "sem_sinal"]]);
  });

  it("sem sinal recente (entre 120 s e 300 s) não alerta nem conta como afastado", () => {
    expect(motivoFora(ponto("x", -27, 200), 9999, AGORA, config)).toBeNull();
  });
});

describe("parsePosicaoComboio", () => {
  it("valida lat/lng e opcionais", () => {
    expect(parsePosicaoComboio({lat: -27, lng: -49})).toEqual({
      ok: true,
      posicao: {lat: -27, lng: -49, precisaoM: null, velocidadeKmh: null, rumo: null},
    });
    expect(parsePosicaoComboio({lat: 91, lng: 0}).ok).toBe(false);
    expect(parsePosicaoComboio({lat: 0, lng: 0, rumo: 400}).ok).toBe(false);
  });
});
