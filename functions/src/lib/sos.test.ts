import {describe, expect, it} from "vitest";
import {
  CONFIG_SOS_PADRAO,
  ERRO_POSICAO_INVALIDA,
  ERRO_TIPO_SOS_INVALIDO,
  atingiuTetoSos,
  destinatariosSos,
  ehTipoSos,
  lerConfigSos,
  normalizarMensagemSos,
  podeResolverSos,
  segundosParaProximoSos,
  textoPushSos,
  ultimoEnvioSos,
  urlSos,
  validarDisparoSos,
} from "./sos";

const AGORA = Date.parse("2026-12-05T10:00:00.000Z");
const iso = (ms: number) => new Date(ms).toISOString();

describe("SOS1 — tipos e config", () => {
  it("aceita só os cinco tipos", () => {
    for (const tipo of ["pane_moto", "acidente", "mal_estar", "perdido", "outro"]) {
      expect(ehTipoSos(tipo)).toBe(true);
    }
    expect(ehTipoSos("incendio")).toBe(false);
    expect(ehTipoSos(undefined)).toBe(false);
  });

  it("config ausente cai no padrão 120 / 5 / 280 e desligada", () => {
    expect(lerConfigSos(null)).toEqual(CONFIG_SOS_PADRAO);
    expect(lerConfigSos({ativo: "sim", intervaloMinSeg: -1})).toEqual(CONFIG_SOS_PADRAO);
    expect(lerConfigSos({ativo: true, intervaloMinSeg: 60, maxPorRoleUsuario: 3, mensagemMax: 100}))
      .toEqual({ativo: true, intervaloMinSeg: 60, maxPorRoleUsuario: 3, mensagemMax: 100});
  });
});

describe("SOS1 — texto e corpo", () => {
  it("apara, colapsa espaços e limita a mensagem", () => {
    expect(normalizarMensagemSos("  pneu   furou \n  ", 280)).toBe("pneu furou");
    expect(normalizarMensagemSos("a".repeat(400), 280)).toHaveLength(280);
    expect(normalizarMensagemSos(42, 280)).toBe("");
  });

  it("tipo inválido dá erro; posição é opcional, mas se vier precisa ser válida", () => {
    expect(validarDisparoSos({tipo: "x"}, {mensagemMax: 280}))
      .toEqual({ok: false, erro: ERRO_TIPO_SOS_INVALIDO});
    expect(validarDisparoSos({tipo: "acidente", lat: 200, lng: 0}, {mensagemMax: 280}))
      .toEqual({ok: false, erro: ERRO_POSICAO_INVALIDA});
    expect(validarDisparoSos({tipo: "acidente", lat: "1", lng: 2}, {mensagemMax: 280}))
      .toEqual({ok: false, erro: ERRO_POSICAO_INVALIDA});

    const semPosicao = validarDisparoSos({tipo: "perdido", mensagem: " oi "}, {mensagemMax: 280});
    expect(semPosicao).toEqual({ok: true, tipo: "perdido", mensagem: "oi", posicao: undefined});

    const comPosicao = validarDisparoSos(
      {tipo: "pane_moto", lat: -26.9, lng: -49.06, precisaoM: 12.6},
      {mensagemMax: 280},
    );
    expect(comPosicao).toMatchObject({ok: true, posicao: {lat: -26.9, lng: -49.06, precisaoM: 13}});
  });

  it("push leva nome, tipo e trecho; avisa sem localização", () => {
    const comPos = textoPushSos("Ana", "acidente", "caí na curva", true);
    expect(comPos.title).toBe("SOS de Ana: Acidente");
    expect(comPos.body).toBe("caí na curva");
    const semPos = textoPushSos("Ana", "perdido", "", false);
    expect(semPos.body).toBe("Localização indisponível.");
    expect(textoPushSos("Ana", "outro", "x".repeat(300), true).body.length).toBeLessThanOrEqual(120);
  });

  it("url aponta para a tela do alerta", () => {
    expect(urlSos("r1", "s1")).toBe("/roles/r1/ao-vivo/sos/s1");
  });
});

describe("SOS1 — intervalo e teto", () => {
  it("menos de 2 min desde o último envio devolve os segundos que faltam", () => {
    expect(segundosParaProximoSos(null, AGORA, 120)).toBe(0);
    expect(segundosParaProximoSos(iso(AGORA - 30_000), AGORA, 120)).toBe(90);
    expect(segundosParaProximoSos(iso(AGORA - 120_000), AGORA, 120)).toBe(0);
    expect(segundosParaProximoSos(iso(AGORA - 119_500), AGORA, 120)).toBe(1);
  });

  it("último envio é o mais recente; teto soma os disparos", () => {
    expect(ultimoEnvioSos([])).toBeNull();
    expect(ultimoEnvioSos([
      {ultimoEnvioEm: iso(AGORA - 5000)},
      {ultimoEnvioEm: iso(AGORA - 1000)},
    ])).toBe(iso(AGORA - 1000));
    expect(atingiuTetoSos([{envios: 2}, {envios: 2}], 5)).toBe(false);
    expect(atingiuTetoSos([{envios: 3}, {envios: 2}], 5)).toBe(true);
  });
});

describe("SOS1 — destinatários e quem resolve", () => {
  it("aceitos + criador, sem o autor, sem bloqueados e sem repetição", () => {
    expect(destinatariosSos({
      criadorId: "lider",
      aceitos: ["a", "b", "autor", "lider", "bloq"],
      autorId: "autor",
      bloqueados: new Set(["bloq"]),
    })).toEqual(["lider", "a", "b"]);
  });

  it("o líder que dispara não recebe o próprio alerta", () => {
    expect(destinatariosSos({
      criadorId: "lider",
      aceitos: ["a"],
      autorId: "lider",
      bloqueados: new Set(),
    })).toEqual(["a"]);
  });

  it("resolve: autor ou criador", () => {
    const role = {criadorId: "lider"};
    expect(podeResolverSos({usuarioId: "autor"}, role, "autor")).toBe(true);
    expect(podeResolverSos({usuarioId: "autor"}, role, "lider")).toBe(true);
    expect(podeResolverSos({usuarioId: "autor"}, role, "outro")).toBe(false);
    expect(podeResolverSos({usuarioId: "autor"}, role, "")).toBe(false);
  });
});
