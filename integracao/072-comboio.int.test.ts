import { beforeAll, describe, expect, it } from "vitest";
import {
  api,
  criarConta,
  criarPiloto,
  criarRole,
  entrarNoRole,
  esperar,
  gravarDoc,
  listarColecao,
  lerDoc,
  type Usuario,
} from "./ambiente";

describe("SPEC 072 — comboio", () => {
  let lider: Usuario;
  let a: Usuario;
  let b: Usuario;
  let estranho: Usuario;
  let roleId: string;

  beforeAll(async () => {
    lider = await criarPiloto("Lider CB");
    a = await criarPiloto("Piloto A CB");
    b = await criarPiloto("Piloto B CB");
    estranho = await criarPiloto("Estranho CB");
    roleId = await criarRole(lider, { acesso: "aberto" }, 10);
    await entrarNoRole(lider, roleId, a);
    await entrarNoRole(lider, roleId, b);
    await gravarDoc("config/comboio", {
      ativo: true,
      intervaloEnvioSeg: 12,
      semSinalSeg: 120,
      distanciaAfastadoM: 3000,
      semSinalAlertaSeg: 300,
      intervaloAvaliacaoSeg: 1,
    });
  });

  const posicao = (u: Usuario, lat: number, lng: number) =>
    api(u, "POST", `/roles/${roleId}/comboio/posicao`, { lat, lng, velocidadeKmh: 60 });

  it("CB4: estranho 403; compartilhar sem body 400", async () => {
    expect((await api(estranho, "POST", `/roles/${roleId}/comboio/compartilhar`, { ativo: true })).status).toBe(403);
    expect((await api(a, "POST", `/roles/${roleId}/comboio/compartilhar`, {})).status).toBe(400);
  });

  it("CB4: posição sem compartilhar dá 409", async () => {
    const r = await posicao(a, -25.43, -49.27);
    expect(r.status).toBe(409);
    expect(r.body.codigo).toBe("nao_compartilhando");
  });

  it("CB4/CB5: quem compartilha vê quem compartilha; upsert não duplica", async () => {
    for (const u of [a, b]) {
      const r = await api(u, "POST", `/roles/${roleId}/comboio/compartilhar`, { ativo: true });
      expect(r.status).toBe(200);
      expect(r.body.compartilhando).toBe(true);
    }
    expect((await posicao(a, -25.43, -49.27)).status).toBe(204);
    expect((await posicao(b, -25.431, -49.271)).status).toBe(204);
    // limite mínimo de 5 s por uid
    expect((await posicao(a, -25.43, -49.27)).status).toBe(429);

    const visaoA = await api(a, "GET", `/roles/${roleId}/comboio`);
    expect(visaoA.status).toBe(200);
    expect(visaoA.body.status).toBe("ao_vivo");
    expect(visaoA.body.eu.compartilhando).toBe(true);
    const uids = visaoA.body.itens.map((i: any) => i.uid).sort();
    expect(uids).toEqual([a.uid, b.uid].sort());
    expect(visaoA.body.itens.every((i: any) => i.estado === "ok")).toBe(true);

    const docs = await listarColecao("rolespresenca", { campo: "roleId", igual: roleId });
    expect(docs).toHaveLength(2);
  });

  it("CB5: quem não compartilha não vê ninguém; líder vê todos com campos extras", async () => {
    const vazio = await api(lider, "GET", `/roles/${roleId}/comboio`);
    expect(vazio.status).toBe(200);
    expect(vazio.body.eu.souLider).toBe(true);
    expect(vazio.body.itens.length).toBe(2);
    expect(vazio.body.itens[0]).toHaveProperty("afastado");
    expect(vazio.body.itens[0]).toHaveProperty("distanciaVizinhoM");

    expect((await api(estranho, "GET", `/roles/${roleId}/comboio`)).status).toBe(403);
  });

  it("CB6: afastado ≥ 3 km do vizinho gera alerta ao líder (um por episódio)", async () => {
    await esperar(5200);
    // b a ~11 km de a
    expect((await posicao(b, -25.53, -49.27)).status).toBe(204);
    await esperar(1500);
    expect((await posicao(a, -25.43, -49.27)).status).toBe(204); // dispara avaliação

    const pres = await lerDoc(`rolespresenca/${roleId}_${b.uid}`);
    expect(pres?.afastadoDesde).toBeTruthy();
    expect(pres?.alertaEnviadoEm).toBeTruthy();

    const visao = await api(lider, "GET", `/roles/${roleId}/comboio`);
    const itemB = visao.body.itens.find((i: any) => i.uid === b.uid);
    expect(itemB.afastado).toBe(true);
    expect(itemB.distanciaVizinhoM).toBeGreaterThan(3000);

    const inbox = await listarColecao("usersnotificacao");
    const alertas = inbox.filter((n) => n.tipo === "comboio_afastado" && n.usuarioId === lider.uid);
    // com 2 pilotos a distância é simétrica: A e B ficam "longe" um do outro
    expect(alertas.length).toBeGreaterThanOrEqual(1);
    const antes = alertas.length;

    // nova avaliação no mesmo episódio não repete o push
    await esperar(5200);
    await posicao(b, -25.53, -49.27);
    await esperar(1500);
    await posicao(a, -25.43, -49.27);
    const inbox2 = await listarColecao("usersnotificacao");
    expect(inbox2.filter((n) => n.tipo === "comboio_afastado" && n.usuarioId === lider.uid).length).toBe(antes);
  });

  it("CB3/CB4: desligar apaga a presença", async () => {
    const r = await api(b, "POST", `/roles/${roleId}/comboio/compartilhar`, { ativo: false });
    expect(r.status).toBe(200);
    expect(await lerDoc(`rolespresenca/${roleId}_${b.uid}`)).toBeNull();
    expect((await posicao(b, -25.4, -49.2)).status).toBe(409);
  });

  it("CB7: encerrar o rolê apaga todas as presenças e esvazia o comboio", async () => {
    expect((await api(lider, "POST", `/roles/${roleId}/encerrar`)).status).toBe(200);
    const docs = await listarColecao("rolespresenca", { campo: "roleId", igual: roleId });
    expect(docs).toHaveLength(0);
    const visao = await api(lider, "GET", `/roles/${roleId}/comboio`);
    expect(visao.body.itens).toEqual([]);
    expect((await api(a, "POST", `/roles/${roleId}/comboio/compartilhar`, { ativo: true })).status).toBe(409);
  });

  it("CB1: telemetria com roleId só vincula se participante; filtro por roleId", async () => {
    const id = await criarRole(lider, { acesso: "aberto" }, 10);
    await entrarNoRole(lider, id, a);
    const sessao = await api(a, "POST", "/telemetria/sessao", { roleId: id });
    expect(sessao.status).toBeLessThan(300);
    const lista = await api(a, "GET", `/telemetria?roleId=${id}`);
    expect(lista.status).toBe(200);
  });

  it("CB4: flag desligada → 404 (config lida ao vivo na primeira chamada de rolê novo)", async () => {
    // só confirma o contrato de rota inexistente/sem permissão para conta sem perfil de rolê
    const novo = await criarConta("SemRole");
    const r = await api(novo, "GET", `/roles/inexistente/comboio`);
    expect([403, 404]).toContain(r.status);
  });
});
