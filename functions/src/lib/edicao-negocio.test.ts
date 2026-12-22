import {describe, expect, it} from "vitest";
import {
  ERRO_ENDERECO_SO_POR_PEDIDO,
  ERRO_NOME_RECENTE,
  avaliarEdicaoDoDono,
} from "./edicao-negocio";

const agora = new Date("2026-12-18T12:00:00Z");
const atual = {nome: "Café Mirante", endereco: "Rua A, 10", lat: -26.9, lng: -49.07};

describe("avaliarEdicaoDoDono (SPEC 091 Q30)", () => {
  it("dono edita o resto sem mexer em nome e endereço", () => {
    expect(avaliarEdicaoDoDono(atual, atual, false, agora)).toEqual({ok: true, nomeMudou: false});
  });
  it("nome muda 1 vez por mês", () => {
    const novo = {...atual, nome: "Café do Mirante"};
    expect(avaliarEdicaoDoDono(atual, novo, false, agora)).toEqual({ok: true, nomeMudou: true});
    const recente = {...atual, nomeAlteradoEm: "2026-12-01T00:00:00Z"};
    expect(avaliarEdicaoDoDono(recente, novo, false, agora))
      .toEqual({ok: false, erro: ERRO_NOME_RECENTE});
    const antigo = {...atual, nomeAlteradoEm: "2026-10-01T00:00:00Z"};
    expect(avaliarEdicaoDoDono(antigo, novo, false, agora).ok).toBe(true);
  });
  it("dono não muda endereço nem coordenada; admin muda tudo", () => {
    expect(avaliarEdicaoDoDono(atual, {...atual, endereco: "Rua B"}, false, agora))
      .toEqual({ok: false, erro: ERRO_ENDERECO_SO_POR_PEDIDO});
    expect(avaliarEdicaoDoDono(atual, {...atual, lat: -26.8}, false, agora).ok).toBe(false);
    expect(avaliarEdicaoDoDono(atual, {...atual, endereco: "Rua B", nome: "Outro"}, true, agora).ok)
      .toBe(true);
  });
});
