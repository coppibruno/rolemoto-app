import {describe, expect, it} from "vitest";
import {
  CONFIG_ROLE_AO_VIVO_PADRAO,
  janelaAoVivo,
  lerConfigRoleAoVivo,
  statusRole,
} from "./status-role";

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const SAIDA = Date.parse("2026-12-05T10:00:00.000Z");
const iso = (ms: number) => new Date(ms).toISOString();

const role = (extra: {iniciado?: number; encerrado?: number} = {}) => ({
  dataHoraSaida: iso(SAIDA),
  iniciadoEm: extra.iniciado === undefined ? null : iso(extra.iniciado),
  encerradoEm: extra.encerrado === undefined ? null : iso(extra.encerrado),
});

describe("statusRole — SPEC 076 CR5", () => {
  it("sem início manual, antes da saída é agendado (sem os 30 min de antecedência)", () => {
    expect(statusRole(role(), SAIDA - 31 * MIN)).toBe("agendado");
    expect(statusRole(role(), SAIDA - 15 * MIN)).toBe("agendado");
    expect(statusRole(role(), SAIDA - 1)).toBe("agendado");
  });

  it("na hora da saída vira ao vivo sozinho", () => {
    expect(statusRole(role(), SAIDA)).toBe("ao_vivo");
    expect(statusRole(role(), SAIDA + HORA)).toBe("ao_vivo");
  });

  it("iniciado cedo já é ao vivo, antes da saída", () => {
    const iniciado = SAIDA - 40 * MIN;
    expect(statusRole(role({iniciado}), iniciado)).toBe("ao_vivo");
    expect(statusRole(role({iniciado}), SAIDA - 10 * MIN)).toBe("ao_vivo");
  });

  it("fim = início efetivo + 12 h", () => {
    expect(statusRole(role(), SAIDA + 12 * HORA - 1)).toBe("ao_vivo");
    expect(statusRole(role(), SAIDA + 12 * HORA)).toBe("encerrado");
    const iniciado = SAIDA - 30 * MIN;
    expect(statusRole(role({iniciado}), iniciado + 12 * HORA - 1)).toBe("ao_vivo");
    expect(statusRole(role({iniciado}), iniciado + 12 * HORA)).toBe("encerrado");
  });

  it("encerradoEm antes do fim vale como fim; depois dele não estica", () => {
    const encerrado = SAIDA + 2 * HORA;
    expect(statusRole(role({encerrado}), SAIDA + HORA)).toBe("ao_vivo");
    expect(statusRole(role({encerrado}), encerrado)).toBe("encerrado");
    expect(statusRole(role({encerrado: SAIDA + 20 * HORA}), SAIDA + 13 * HORA)).toBe("encerrado");
  });

  it("aceita Date e respeita a duração da config", () => {
    const config = {...CONFIG_ROLE_AO_VIVO_PADRAO, duracaoPadraoHoras: 2};
    expect(statusRole(role(), new Date(SAIDA + HORA), config)).toBe("ao_vivo");
    expect(statusRole(role(), SAIDA + 2 * HORA, config)).toBe("encerrado");
  });

  it("saída inválida fica agendado e sem janela", () => {
    const quebrado = {dataHoraSaida: "x", iniciadoEm: null, encerradoEm: null};
    expect(statusRole(quebrado, SAIDA)).toBe("agendado");
    expect(janelaAoVivo(quebrado)).toBeNull();
  });

  it("a janela começa no início manual ou na saída", () => {
    expect(janelaAoVivo(role())?.inicio).toBe(SAIDA);
    expect(janelaAoVivo(role({iniciado: SAIDA - DIA / 24}))?.inicio).toBe(SAIDA - HORA);
  });
});

describe("lerConfigRoleAoVivo", () => {
  it("doc ausente ou inválido usa 12 h / 60 min", () => {
    expect(lerConfigRoleAoVivo(undefined)).toEqual(CONFIG_ROLE_AO_VIVO_PADRAO);
    expect(lerConfigRoleAoVivo({duracaoPadraoHoras: "x", inicioAntecipadoMaxMin: -1}))
      .toEqual(CONFIG_ROLE_AO_VIVO_PADRAO);
  });

  it("usa os valores do doc", () => {
    expect(lerConfigRoleAoVivo({duracaoPadraoHoras: 8, inicioAntecipadoMaxMin: 30}))
      .toEqual({duracaoPadraoHoras: 8, inicioAntecipadoMaxMin: 30});
  });
});
