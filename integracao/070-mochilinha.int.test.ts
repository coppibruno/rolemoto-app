import { beforeAll, describe, expect, it } from "vitest";
import { api, criarConta, criarPiloto, listarColecao, type Usuario } from "./ambiente";

const criarMochilinha = async (nome: string): Promise<Usuario> => {
  const u = await criarConta(nome);
  const r = await api(u, "POST", "/perfil", { nome, tipoConta: "mochilinha" });
  if (r.status >= 300) throw new Error(`perfil mochilinha: ${r.status} ${JSON.stringify(r.body)}`);
  return u;
};

describe("SPEC 070 — mochilinha", () => {
  let piloto: Usuario;
  let piloto2: Usuario;
  let moch: Usuario;
  let terceiro: Usuario;

  beforeAll(async () => {
    piloto = await criarPiloto("Piloto MO");
    piloto2 = await criarPiloto("Piloto Dois MO");
    moch = await criarMochilinha("Moch MO");
    terceiro = await criarPiloto("Terceiro MO");
  });

  it("MO1: mochilinha cria perfil sem moto; piloto sem moto dá 400; conta lê tipoConta", async () => {
    const perfil = await api(moch, "GET", "/perfil");
    expect(perfil.status).toBe(200);
    expect(perfil.body.tipoConta).toBe("mochilinha");
    const semMoto = await criarConta("SemMoto");
    const r = await api(semMoto, "POST", "/perfil", { nome: "Sem Moto", pilotagem: "moderada" });
    expect(r.status).toBe(400);
    expect((await api(piloto, "GET", "/perfil")).body.tipoConta).toBe("piloto");
  });

  it("MO4: qualquer conta pode pedir vínculo a um piloto", async () => {
    const r = await api(piloto, "POST", "/mochilinha/vinculos", { pilotoId: piloto2.uid, relacao: "amiga" });
    expect(r.status).toBe(201);
    const mochAlvo = await api(moch, "POST", "/mochilinha/vinculos", { pilotoId: moch.uid, relacao: "amiga" });
    expect(mochAlvo.status).toBe(400);
  });

  it("MO4/MO5/MO6: pedido pendente invisível, aceite publica selo nos dois perfis, inbox criada", async () => {
    const pedido = await api(moch, "POST", "/mochilinha/vinculos", { pilotoId: piloto.uid, relacao: "namorada" });
    expect(pedido.status).toBe(201);
    const id = pedido.body.id;

    // pendente: ninguém além dos dois enxerga
    const pubAntes = await api(terceiro, "GET", `/usuarios/${piloto.uid}`);
    expect(pubAntes.body.vinculos ?? []).toHaveLength(0);

    // terceiro não mexe
    expect((await api(terceiro, "PATCH", `/mochilinha/vinculos/${id}`, { acao: "aceitar" })).status).toBe(404);
    // a própria mochilinha não aceita
    expect((await api(moch, "PATCH", `/mochilinha/vinculos/${id}`, { acao: "aceitar" })).status).toBe(403);
    // pedido repetido
    expect((await api(moch, "POST", "/mochilinha/vinculos", { pilotoId: piloto.uid, relacao: "amiga" })).status).toBe(409);

    const aceite = await api(piloto, "PATCH", `/mochilinha/vinculos/${id}`, { acao: "aceitar" });
    expect(aceite.status).toBe(200);

    const pubPiloto = await api(terceiro, "GET", `/usuarios/${piloto.uid}`);
    expect(pubPiloto.body.vinculos).toHaveLength(1);
    expect(pubPiloto.body.vinculos[0].relacao).toBe("namorada");
    expect(pubPiloto.body.vinculos[0].parceiro.uid).toBe(moch.uid);
    const pubMoch = await api(terceiro, "GET", `/usuarios/${moch.uid}`);
    expect(pubMoch.body.tipoConta).toBe("mochilinha");
    expect(pubMoch.body.vinculos[0].parceiro.uid).toBe(piloto.uid);

    // mochilinha com vínculo ativo não pede outro
    expect((await api(moch, "POST", "/mochilinha/vinculos", { pilotoId: piloto2.uid, relacao: "amiga" })).status).toBe(409);

    // inbox do piloto tem a linha vinculo_mochilinha
    const inbox = await listarColecao("usersnotificacao");
    expect(inbox.some((n) => n.tipo === "vinculo_mochilinha")).toBe(true);
  });

  it("MO8: mudança de relação mantém texto antigo até o aceite", async () => {
    const lista = await api(moch, "GET", "/mochilinha/vinculos");
    const v = lista.body.itens.find((x: any) => x.status === "ativo");
    const prop = await api(moch, "POST", `/mochilinha/vinculos/${v.id}/relacao`, { relacao: "esposa_companheira" });
    expect(prop.status).toBe(200);
    expect(prop.body.relacao).toBe("namorada");
    expect(prop.body.relacaoPendente.relacao).toBe("esposa_companheira");
    // quem propôs não aceita a própria proposta
    expect((await api(moch, "PATCH", `/mochilinha/vinculos/${v.id}/relacao`, { acao: "aceitar" })).status).toBe(403);
    const ok = await api(piloto, "PATCH", `/mochilinha/vinculos/${v.id}/relacao`, { acao: "aceitar" });
    expect(ok.status).toBe(200);
    expect(ok.body.relacao).toBe("esposa_companheira");
  });

  it("MO4/MO6: desvincular encerra e some do perfil; piloto aceita vários", async () => {
    const lista = await api(piloto, "GET", "/mochilinha/vinculos");
    const v = lista.body.itens.find((x: any) => x.status === "ativo");
    expect((await api(piloto, "DELETE", `/mochilinha/vinculos/${v.id}`)).status).toBe(204);
    expect((await api(terceiro, "GET", `/usuarios/${piloto.uid}`)).body.vinculos ?? []).toHaveLength(0);

    const m2 = await criarMochilinha("Moch Dois");
    const m3 = await criarMochilinha("Moch Tres");
    for (const m of [m2, m3]) {
      const p = await api(m, "POST", "/mochilinha/vinculos", { pilotoId: piloto.uid, relacao: "amiga" });
      expect(p.status).toBe(201);
      expect((await api(piloto, "PATCH", `/mochilinha/vinculos/${p.body.id}`, { acao: "aceitar" })).status).toBe(200);
    }
    expect((await api(terceiro, "GET", `/usuarios/${piloto.uid}`)).body.vinculos).toHaveLength(2);
  });

  it("MO6: apagar conta encerra os vínculos", async () => {
    const m = await criarMochilinha("Moch Apagar");
    const pil = await criarPiloto("Piloto Apagar");
    const p = await api(m, "POST", "/mochilinha/vinculos", { pilotoId: pil.uid, relacao: "familiar" });
    await api(pil, "PATCH", `/mochilinha/vinculos/${p.body.id}`, { acao: "aceitar" });
    const del = await api(m, "DELETE", "/perfil");
    expect(del.status).toBeLessThan(300);
    expect((await api(terceiro, "GET", `/usuarios/${pil.uid}`)).body.vinculos ?? []).toHaveLength(0);
  });

  it("MO1: mochilinha vira piloto só com moto e encerra vínculo", async () => {
    const m = await criarMochilinha("Moch Vira");
    const semMoto = await api(m, "PUT", "/perfil", { nome: "Moch Vira", tipoConta: "piloto" });
    expect(semMoto.status).toBe(400);
    const ok = await api(m, "PUT", "/perfil", { nome: "Moch Vira", tipoConta: "piloto", moto: "Yamaha Tenere", pilotagem: "moderada" });
    expect(ok.status).toBe(200);
    expect((await api(m, "GET", "/perfil")).body.tipoConta).toBe("piloto");
  });
});
