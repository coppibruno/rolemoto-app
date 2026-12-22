import {describe, expect, it} from "vitest";
import {instrucaoFlyer, lerRascunhoFlyer} from "./ler-flyer-evento";

describe("lerRascunhoFlyer (SPEC 091 AP10)", () => {
  it("preenche o que achar, mesmo sem data futura", () => {
    const r = lerRascunhoFlyer({
      titulo: "Moto Fest Serra",
      abertura: "2024-01-10T14:00",
      encerramento: null,
      tipo: "festival",
      acesso: "gratis",
      lugar: "Praça Central",
      cidade: "Lages",
      uf: "sc",
    });
    expect(r?.titulo).toBe("Moto Fest Serra");
    expect(r?.tipo).toBe("festival");
    expect(r?.acesso).toBe("gratis");
    expect(r?.uf).toBe("SC");
    expect(r?.foraDoSul).toBe(false);
    expect(r?.abertura).toBe("2024-01-10T17:00:00.000Z");
  });

  it("avisa fora do Sul e ignora tipo inventado", () => {
    const r = lerRascunhoFlyer(JSON.stringify({
      titulo: "Encontro", abertura: null, tipo: "rave", acesso: null,
      lugar: "", cidade: "Campinas", uf: "SP",
    }));
    expect(r?.foraDoSul).toBe(true);
    expect(r?.tipo).toBeNull();
    expect(r?.abertura).toBeNull();
  });

  it("link do ingresso só com a legenda colada; encerramento absurdo some", () => {
    const base = {
      titulo: "Track", abertura: "2026-12-20T10:00", encerramento: "2026-12-19T10:00",
      tipo: "track_day", acesso: "ingresso", lugar: "", cidade: "", uf: "",
    };
    expect(lerRascunhoFlyer(base)?.linkIngresso).toBeNull();
    const r = lerRascunhoFlyer(base, {legenda: "Ingressos: https://sympla.com.br/x"});
    expect(r?.linkIngresso).toBe("https://sympla.com.br/x");
    expect(r?.encerramento).toBeNull();
  });

  it("lixo ou vazio vira null", () => {
    expect(lerRascunhoFlyer("não é json")).toBeNull();
    expect(lerRascunhoFlyer({titulo: null, abertura: null, lugar: "", cidade: ""})).toBeNull();
  });

  it("flyer só com o dia vale meio-dia; ano distante vira null", () => {
    const agora = new Date("2026-12-22T15:00:00-03:00");
    expect(lerRascunhoFlyer({titulo: "X", abertura: "2027-03-27"}, {agora})?.abertura)
      .toBe("2027-03-27T15:00:00.000Z");
    expect(lerRascunhoFlyer({titulo: "X", abertura: "2032-12-19T17:00"}, {agora})?.abertura)
      .toBeNull();
  });

  it("diz à IA que dia é hoje, no fuso de Brasília", () => {
    expect(instrucaoFlyer(new Date("2026-12-23T01:00:00Z"))).toContain("Hoje é 2026-12-22.");
  });
});
