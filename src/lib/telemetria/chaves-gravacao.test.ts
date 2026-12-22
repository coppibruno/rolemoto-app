import { describe, expect, it } from "vitest";
import {
  CHAVE_SESSAO_BASE,
  chaveDaConta,
  uidDaChave,
} from "./chaves-gravacao";

describe("chaves-gravacao", () => {
  it("acrescenta o uid à chave", () => {
    expect(chaveDaConta(CHAVE_SESSAO_BASE, "u1")).toBe("rolemoto.telemetria.sessao.u1");
  });

  it("contas diferentes nunca compartilham a chave", () => {
    expect(chaveDaConta(CHAVE_SESSAO_BASE, "a")).not.toBe(chaveDaConta(CHAVE_SESSAO_BASE, "b"));
  });

  it("sem uid usa só a base", () => {
    expect(chaveDaConta(CHAVE_SESSAO_BASE, null)).toBe(CHAVE_SESSAO_BASE);
    expect(chaveDaConta(CHAVE_SESSAO_BASE, undefined)).toBe(CHAVE_SESSAO_BASE);
  });

  it("lê o uid de volta e reconhece a chave antiga", () => {
    expect(uidDaChave(CHAVE_SESSAO_BASE, "rolemoto.telemetria.sessao.u1")).toBe("u1");
    expect(uidDaChave(CHAVE_SESSAO_BASE, CHAVE_SESSAO_BASE)).toBeNull();
  });
});
