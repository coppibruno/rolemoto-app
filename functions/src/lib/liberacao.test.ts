import {describe, expect, it} from "vitest";
import {lerCorpoLiberacao, liberacaoVigente, montarLiberacao} from "./liberacao";

const base = {ativo: true, liberadoPor: "adm", liberadoEm: "2026-12-01T00:00:00Z"};
const agora = new Date("2026-12-18T12:00:00Z");

describe("liberacaoVigente", () => {
  it("ativa sem validade vale", () => {
    expect(liberacaoVigente(base, agora)).toBe(true);
  });
  it("validade passada ou inativa não vale", () => {
    expect(liberacaoVigente({...base, ate: "2026-12-10T00:00:00Z"}, agora)).toBe(false);
    expect(liberacaoVigente({...base, ate: "2027-01-10T00:00:00Z"}, agora)).toBe(true);
    expect(liberacaoVigente({...base, ativo: false}, agora)).toBe(false);
    expect(liberacaoVigente(null, agora)).toBe(false);
  });
});

describe("lerCorpoLiberacao", () => {
  it("aceita ativo sem validade e rejeita validade passada", () => {
    expect(lerCorpoLiberacao({ativo: true}, agora)).toEqual({ok: true, ativo: true, ate: null});
    expect(lerCorpoLiberacao({ativo: true, ate: "2026-12-01"}, agora)).toMatchObject({ok: false});
    expect(lerCorpoLiberacao({ativo: false, ate: "2026-12-01"}, agora)).toMatchObject({ok: true});
    expect(lerCorpoLiberacao({}, agora)).toMatchObject({ok: false});
  });
  it("monta a liberação com quem liberou", () => {
    expect(montarLiberacao("adm", true, null, agora)).toEqual({
      ativo: true, liberadoPor: "adm", liberadoEm: agora.toISOString(),
    });
  });
});
