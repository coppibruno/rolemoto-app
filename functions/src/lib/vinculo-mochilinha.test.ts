import {describe, expect, it} from "vitest";
import type {VinculoMochilinha} from "../types/vinculo-mochilinha";
import {
  decidirPedido,
  decidirRelacao,
  encerrarVinculo,
  ERRO_JA_PEDIU,
  ERRO_JA_TEM_ATIVO,
  ERRO_RECUSA_RECENTE,
  ERRO_TETO_PENDENTES,
  ESPERA_APOS_RECUSA_MS,
  outroLado,
  papelEncerradoNaTroca,
  papelNoVinculo,
  proporRelacao,
  tipoContaDe,
  validarPedido,
  type EntradaPedido,
} from "./vinculo-mochilinha";

const AGORA = new Date("2026-12-02T12:00:00.000Z");
const ISO = AGORA.toISOString();

const vinculo = (extra: Partial<VinculoMochilinha> = {}): VinculoMochilinha => ({
  id: "v1",
  mochilinhaId: "mel",
  pilotoId: "beto",
  relacao: "namorada",
  relacaoPendente: null,
  status: "pendente",
  encerradoPor: null,
  recusadoEm: null,
  aceitoEm: null,
  encerradoEm: null,
  createdAt: ISO,
  updatedAt: ISO,
  ...extra,
});

const pedido = (extra: Partial<EntradaPedido> = {}): EntradaPedido => ({
  mochilinhaUid: "mel",
  tipoContaMochilinha: "mochilinha",
  pilotoUid: "beto",
  tipoContaPiloto: "piloto",
  bloqueado: false,
  relacao: "namorada",
  vinculosDaMochilinha: [],
  agora: AGORA,
  ...extra,
});

describe("tipo de conta", () => {
  it("ausente ou estranho lê como piloto", () => {
    expect(tipoContaDe(undefined)).toBe("piloto");
    expect(tipoContaDe("garupa")).toBe("piloto");
    expect(tipoContaDe("mochilinha")).toBe("mochilinha");
  });

  it("troca de tipo encerra o papel antigo", () => {
    expect(papelEncerradoNaTroca("piloto", "piloto")).toBeNull();
    expect(papelEncerradoNaTroca("mochilinha", "piloto")).toBe("mochilinha");
    expect(papelEncerradoNaTroca("piloto", "mochilinha")).toBe("piloto");
  });
});

describe("papel e outro lado", () => {
  it("acha o lado de cada uid e nega o terceiro", () => {
    const v = vinculo();
    expect(papelNoVinculo(v, "mel")).toBe("mochilinha");
    expect(papelNoVinculo(v, "beto")).toBe("piloto");
    expect(papelNoVinculo(v, "caio")).toBeNull();
    expect(outroLado(v, "mel")).toBe("beto");
    expect(outroLado(v, "caio")).toBeNull();
  });
});

describe("validarPedido", () => {
  it("pedido válido devolve a relação", () => {
    expect(validarPedido(pedido())).toEqual({ok: true, relacao: "namorada"});
  });

  it("relação fora da lista é 400; si mesma é 400", () => {
    expect(validarPedido(pedido({relacao: "ex"}))).toMatchObject({status: 400});
    expect(validarPedido(pedido({pilotoUid: "mel"}))).toMatchObject({status: 400});
  });

  it("piloto não pede; alvo mochilinha é 400; ausente ou bloqueado é 404", () => {
    expect(validarPedido(pedido({tipoContaMochilinha: "piloto"}))).toMatchObject({status: 403});
    expect(validarPedido(pedido({tipoContaPiloto: "mochilinha"}))).toMatchObject({status: 400});
    expect(validarPedido(pedido({tipoContaPiloto: null}))).toMatchObject({status: 404});
    expect(validarPedido(pedido({bloqueado: true}))).toMatchObject({status: 404});
  });

  it("com vínculo ativo não pede outro", () => {
    const r = validarPedido(pedido({
      pilotoUid: "caio",
      vinculosDaMochilinha: [vinculo({status: "ativo"})],
    }));
    expect(r).toEqual({ok: false, status: 409, erro: ERRO_JA_TEM_ATIVO});
  });

  it("pedido repetido ao mesmo piloto é 409", () => {
    const r = validarPedido(pedido({vinculosDaMochilinha: [vinculo()]}));
    expect(r).toEqual({ok: false, status: 409, erro: ERRO_JA_PEDIU});
  });

  it("teto de 3 pendentes", () => {
    const tres = ["a", "b", "c"].map((p, i) => vinculo({id: `v${i}`, pilotoId: p}));
    expect(validarPedido(pedido({vinculosDaMochilinha: tres})))
      .toEqual({ok: false, status: 409, erro: ERRO_TETO_PENDENTES});
    expect(validarPedido(pedido({vinculosDaMochilinha: tres.slice(0, 2)})).ok).toBe(true);
  });

  it("recusado: mesma dupla só depois de 7 dias", () => {
    const recente = vinculo({
      status: "recusado",
      recusadoEm: new Date(AGORA.getTime() - ESPERA_APOS_RECUSA_MS + 1000).toISOString(),
    });
    expect(validarPedido(pedido({vinculosDaMochilinha: [recente]})))
      .toEqual({ok: false, status: 409, erro: ERRO_RECUSA_RECENTE});
    const antigo = vinculo({
      status: "recusado",
      recusadoEm: new Date(AGORA.getTime() - ESPERA_APOS_RECUSA_MS - 1000).toISOString(),
    });
    expect(validarPedido(pedido({vinculosDaMochilinha: [antigo]})).ok).toBe(true);
    expect(validarPedido(pedido({
      pilotoUid: "caio",
      vinculosDaMochilinha: [recente],
    })).ok).toBe(true);
  });

  it("encerrado não bloqueia novo pedido", () => {
    expect(validarPedido(pedido({
      vinculosDaMochilinha: [vinculo({status: "encerrado"})],
    })).ok).toBe(true);
  });
});

describe("decidirPedido", () => {
  it("piloto aceita: pendente → ativo, avisa a mochilinha", () => {
    const r = decidirPedido(vinculo(), "beto", "aceitar", ISO);
    expect(r).toMatchObject({
      ok: true,
      patch: {status: "ativo", aceitoEm: ISO},
      statusEsperado: ["pendente"],
      subtipo: "aceito",
      destinatario: "mel",
    });
  });

  it("piloto recusa: pendente → recusado", () => {
    expect(decidirPedido(vinculo(), "beto", "recusar", ISO))
      .toMatchObject({ok: true, patch: {status: "recusado", recusadoEm: ISO}});
  });

  it("mochilinha não decide; terceiro é 404; ação inválida 400; decidido 409", () => {
    expect(decidirPedido(vinculo(), "mel", "aceitar", ISO)).toMatchObject({status: 403});
    expect(decidirPedido(vinculo(), "caio", "aceitar", ISO)).toMatchObject({status: 404});
    expect(decidirPedido(vinculo(), "beto", "talvez", ISO)).toMatchObject({status: 400});
    expect(decidirPedido(vinculo({status: "ativo"}), "beto", "aceitar", ISO))
      .toMatchObject({status: 409});
  });
});

describe("encerrarVinculo", () => {
  it("qualquer lado encerra pendente ou ativo e avisa o outro", () => {
    expect(encerrarVinculo(vinculo({status: "ativo"}), "beto", ISO)).toMatchObject({
      ok: true,
      patch: {status: "encerrado", encerradoPor: "beto", encerradoEm: ISO},
      destinatario: "mel",
    });
    expect(encerrarVinculo(vinculo(), "mel", ISO)).toMatchObject({destinatario: "beto"});
  });

  it("já encerrado ou recusado é 409; terceiro 404", () => {
    expect(encerrarVinculo(vinculo({status: "encerrado"}), "mel", ISO))
      .toMatchObject({status: 409});
    expect(encerrarVinculo(vinculo({status: "recusado"}), "mel", ISO))
      .toMatchObject({status: 409});
    expect(encerrarVinculo(vinculo(), "caio", ISO)).toMatchObject({status: 404});
  });
});

describe("mudança de relação", () => {
  const ativo = vinculo({status: "ativo"});

  it("qualquer lado propõe; a relação antiga continua até o aceite", () => {
    const r = proporRelacao(ativo, "beto", "esposa_companheira");
    expect(r).toMatchObject({
      ok: true,
      patch: {relacaoPendente: {relacao: "esposa_companheira", propostaPor: "beto"}},
      subtipo: "relacao_proposta",
      destinatario: "mel",
    });
    expect(r.ok && "relacao" in r.patch).toBe(false);
  });

  it("propor exige ativo, relação válida e diferente", () => {
    expect(proporRelacao(vinculo(), "mel", "amiga")).toMatchObject({status: 409});
    expect(proporRelacao(ativo, "mel", "ex")).toMatchObject({status: 400});
    expect(proporRelacao(ativo, "mel", "namorada")).toMatchObject({status: 400});
    expect(proporRelacao(ativo, "caio", "amiga")).toMatchObject({status: 404});
  });

  it("só a parte oposta decide; aceitar troca a relação", () => {
    const comProposta = vinculo({
      status: "ativo",
      relacaoPendente: {relacao: "esposa_companheira", propostaPor: "beto"},
    });
    expect(decidirRelacao(comProposta, "beto", "aceitar")).toMatchObject({status: 403});
    expect(decidirRelacao(comProposta, "mel", "aceitar")).toMatchObject({
      ok: true,
      patch: {relacao: "esposa_companheira", relacaoPendente: null},
      subtipo: "relacao_aceita",
      destinatario: "beto",
    });
    expect(decidirRelacao(comProposta, "mel", "recusar")).toMatchObject({
      ok: true,
      patch: {relacaoPendente: null},
      subtipo: "relacao_recusada",
    });
  });

  it("sem proposta é 409", () => {
    expect(decidirRelacao(ativo, "mel", "aceitar")).toMatchObject({status: 409});
  });
});
