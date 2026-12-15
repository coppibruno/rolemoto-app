import {describe, expect, it} from "vitest";
import {
  normalizarInstagram,
  organizadorAoDeixarLider,
  organizadorAoVirarLider,
  organizadorPublico,
  temPermissao,
  validarDecisaoAdmin,
  validarPedidoOrganizador,
} from "./organizador";
import type {Organizador} from "../types/organizador";

const base: Organizador = {
  status: "aprovado",
  empresa: "Binski Detail",
  instagram: "binskidetail",
  permissoes: ["criarServico"],
  motivo: null,
  pedidoEm: null,
  decididoEm: null,
  decididoPor: "script",
  origemLider: false,
};

describe("normalizarInstagram", () => {
  it("aceita @, nome solto e URL", () => {
    expect(normalizarInstagram("@BinskiDetail")).toEqual({ok: true, valor: "binskidetail"});
    expect(normalizarInstagram("https://www.instagram.com/binskidetail/"))
      .toEqual({ok: true, valor: "binskidetail"});
    expect(normalizarInstagram("instagram.com/riders.bnu?igsh=x"))
      .toEqual({ok: true, valor: "riders.bnu"});
  });
  it("vazio vira null e lixo falha", () => {
    expect(normalizarInstagram("  ")).toEqual({ok: true, valor: null});
    expect(normalizarInstagram(undefined)).toEqual({ok: true, valor: null});
    expect(normalizarInstagram("nome com espaço").ok).toBe(false);
  });
});

describe("validarPedidoOrganizador", () => {
  it("exige empresa", () => {
    expect(validarPedidoOrganizador({empresa: " "}).ok).toBe(false);
    expect(validarPedidoOrganizador({empresa: "RidersBnu", instagram: "@ridersblumenau"}))
      .toEqual({ok: true, valor: {empresa: "RidersBnu", instagram: "ridersblumenau", fotografo: false}});
  });
});

describe("temPermissao", () => {
  it("admin pode tudo", () => {
    expect(temPermissao({admin: true}, "criarLocal")).toBe(true);
  });
  it("organizador só o liberado e só aprovado", () => {
    expect(temPermissao({organizador: base}, "criarServico")).toBe(true);
    expect(temPermissao({organizador: base}, "criarEvento")).toBe(false);
    expect(temPermissao({organizador: {...base, status: "pendente"}}, "criarServico")).toBe(false);
    expect(temPermissao({}, "criarServico")).toBe(false);
    expect(temPermissao(null, "criarServico")).toBe(false);
  });
});

describe("validarDecisaoAdmin", () => {
  it("recusa limpa permissões e guarda motivo", () => {
    const v = validarDecisaoAdmin({
      status: "recusado",
      empresa: "X Eventos",
      permissoes: ["criarEvento"],
      motivo: "  Manda o CNPJ  ",
      aoVivo: true,
    });
    expect(v).toMatchObject({ok: true, valor: {permissoes: [], motivo: "Manda o CNPJ"}});
  });
  it("aprova com permissões na ordem canônica, sem repetir", () => {
    const v = validarDecisaoAdmin({
      status: "aprovado",
      empresa: "X Eventos",
      permissoes: ["criarMotoclube", "criarEvento", "criarLocal", "criarEvento", "hack"],
    });
    expect(v).toMatchObject({
      ok: true,
      valor: {
        permissoes: ["criarLocal", "criarEvento", "criarMotoclube"],
        motivo: null,
        aoVivo: null,
      },
    });
  });
  it("status inválido", () => {
    expect(validarDecisaoAdmin({status: "x", empresa: "Ok"}).ok).toBe(false);
  });
});

describe("criarMotoclube", () => {
  it("só vale aprovado e com a permissão", () => {
    const org = {...base, permissoes: ["criarMotoclube" as const]};
    expect(temPermissao({organizador: org}, "criarMotoclube")).toBe(true);
    expect(temPermissao({organizador: base}, "criarMotoclube")).toBe(false);
    expect(temPermissao({organizador: {...org, status: "recusado"}}, "criarMotoclube")).toBe(false);
  });
});

describe("liderança", () => {
  it("líder novo sem papel vira organizador aprovado com criarEvento", () => {
    const org = organizadorAoVirarLider(null, "RidersBnu", "2026-12-09T00:00:00.000Z");
    expect(org).toMatchObject({
      status: "aprovado",
      empresa: "RidersBnu",
      permissoes: ["criarEvento"],
      decididoPor: "lideranca",
      origemLider: true,
    });
  });
  it("organizador aprovado ganha criarEvento somado", () => {
    expect(organizadorAoVirarLider(base, "C", "x")?.permissoes)
      .toEqual(["criarServico", "criarEvento"]);
  });
  it("quem já tem criarEvento não muda", () => {
    expect(organizadorAoVirarLider({...base, permissoes: ["criarEvento"]}, "C", "x")).toBeNull();
  });
  it("sair da liderança tira só o que veio dela", () => {
    expect(organizadorAoDeixarLider({...base, permissoes: ["criarEvento"], origemLider: true}))
      .toBeNull();
    expect(organizadorAoDeixarLider({
      ...base,
      permissoes: ["criarServico", "criarEvento"],
      origemLider: true,
    })).toMatchObject({permissoes: ["criarServico"], origemLider: false});
    expect(organizadorAoDeixarLider({...base, permissoes: ["criarEvento"]})).toBeUndefined();
    expect(organizadorAoDeixarLider(null)).toBeUndefined();
  });
});

describe("organizadorPublico", () => {
  it("só aprovado vira tag", () => {
    expect(organizadorPublico(base)).toEqual({empresa: "Binski Detail", instagram: "binskidetail", fotografo: false});
    expect(organizadorPublico({...base, status: "pendente"})).toBeNull();
  });
});
