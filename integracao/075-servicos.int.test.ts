import { beforeAll, describe, expect, it } from "vitest";
import { api, criarPiloto, gravarDoc, tornarAdmin, type Usuario } from "./ambiente";

const corpo = (extra: Record<string, unknown> = {}) => ({
  nome: `Oficina Teste ${Math.random().toString(36).slice(2, 7)}`,
  endereco: "Rua das Oficinas 100, Curitiba",
  lat: -25.43,
  lng: -49.27,
  categoria: "oficina_mecanica",
  aberto24h: true,
  facilidades: [],
  ...extra,
});

describe("SPEC 075 — serviços", () => {
  let admin: Usuario;
  let piloto: Usuario;
  let dono: Usuario;

  beforeAll(async () => {
    admin = await criarPiloto("Admin SV");
    await tornarAdmin(admin);
    piloto = await criarPiloto("Piloto SV");
    dono = await criarPiloto("Dono SV");
  });

  it("SV3: só admin cadastra serviço", async () => {
    expect((await api(piloto, "POST", "/servicos", corpo())).status).toBe(403);
    const ok = await api(admin, "POST", "/servicos", corpo());
    expect(ok.status).toBeLessThan(300);
  });

  it("SV2: serviço não aparece em /locais e local não aparece em /servicos; detalhe de tipo errado dá 404", async () => {
    const sv = await api(admin, "POST", "/servicos", corpo({ nome: "Pneus do Zé SV2", categoria: "pneus" }));
    const svId = sv.body.id ?? sv.body.local?.id;
    expect(svId).toBeTruthy();

    const lc = await api(admin, "POST", "/locais", {
      nome: "Mirante Local SV2",
      endereco: "Estrada do Mirante, Morretes",
      lat: -25.47,
      lng: -48.83,
      categoria: "mirante",
      facilidades: [],
      aberto24h: true,
    });
    expect(lc.status).toBeLessThan(300);
    const lcId = lc.body.id ?? lc.body.local?.id;

    const listaServ = await api(piloto, "GET", "/servicos");
    const idsServ = (listaServ.body.itens ?? listaServ.body).map((x: any) => x.id);
    expect(idsServ).toContain(svId);
    expect(idsServ).not.toContain(lcId);

    const listaLoc = await api(piloto, "GET", "/locais");
    const idsLoc = (listaLoc.body.itens ?? listaLoc.body).map((x: any) => x.id);
    expect(idsLoc).toContain(lcId);
    expect(idsLoc).not.toContain(svId);

    expect((await api(piloto, "GET", `/locais/${svId}`)).status).toBe(404);
    expect((await api(piloto, "GET", `/servicos/${lcId}`)).status).toBe(404);
    expect((await api(piloto, "GET", `/servicos/${svId}`)).status).toBe(200);
  });

  it("SV5: filtro por categoria e busca por nome", async () => {
    await api(admin, "POST", "/servicos", corpo({ nome: "Lava Rápido Brilho", categoria: "lava_rapido" }));
    const r = await api(piloto, "GET", "/servicos?categoria=lava_rapido");
    const nomes = (r.body.itens ?? r.body).map((x: any) => x.nome);
    expect(nomes).toContain("Lava Rápido Brilho");
    expect((r.body.itens ?? r.body).every((x: any) => x.categoria === "lava_rapido")).toBe(true);
    const q = await api(piloto, "GET", "/servicos?q=brilho");
    expect((q.body.itens ?? q.body).map((x: any) => x.nome)).toContain("Lava Rápido Brilho");
    expect((await api(piloto, "GET", "/servicos?categoria=inexistente")).status).toBe(400);
  });

  it("SV3/SV8: admin vincula dono, que enxerga o balcão do serviço", async () => {
    const sv = await api(admin, "POST", "/servicos", corpo({ nome: "Eletrica Dono SV8", categoria: "eletrica_injecao" }));
    const id = sv.body.id ?? sv.body.local?.id;
    const v = await api(admin, "PUT", `/locais/${id}/dono`, { uid: dono.uid });
    expect(v.status).toBeLessThan(300);
    const balcao = await api(dono, "GET", `/locais/${id}/balcao`);
    expect(balcao.status).toBe(200);
  });

  it("SV4: sugestão de serviço chega na fila do admin com tipo servico", async () => {
    const s = await api(piloto, "POST", "/servicos/sugestoes", {
      nome: "Guincho 24h Sugerido",
      endereco: "Av. Principal 500, Curitiba",
      lat: -25.44,
      lng: -49.26,
      categoria: "guincho_socorro",
    });
    expect(s.status).toBe(201);
    const fila = await api(admin, "GET", "/sugestoes-locais?tipo=servico");
    expect(fila.status).toBe(200);
    const itens = fila.body.itens ?? fila.body.sugestoes ?? fila.body;
    expect(JSON.stringify(itens)).toContain("Guincho 24h Sugerido");
    const filaLocal = await api(admin, "GET", "/sugestoes-locais?tipo=local");
    expect(JSON.stringify(filaLocal.body)).not.toContain("Guincho 24h Sugerido");
  });

  it("SV1: oficina antiga (sem tipo) é lida como serviço", async () => {
    await gravarDoc("locais/oficina-legada", {
      nome: "Oficina Legada",
      endereco: "Rua Antiga 1",
      categoria: "oficina",
      lat: -25.4,
      lng: -49.2,
      fotos: [],
      ativo: true,
    });
    const loc = await api(piloto, "GET", "/locais");
    expect(JSON.stringify(loc.body)).not.toContain("Oficina Legada");
  });
});
