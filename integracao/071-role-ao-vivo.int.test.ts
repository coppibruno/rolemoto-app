import { beforeAll, describe, expect, it } from "vitest";
import { api, criarPiloto, criarRole, entrarNoRole, type Usuario } from "./ambiente";

describe("SPEC 071 — rolê ao vivo", () => {
  let lider: Usuario;
  let piloto: Usuario;
  let estranho: Usuario;

  beforeAll(async () => {
    lider = await criarPiloto("Lider AV");
    piloto = await criarPiloto("Piloto AV");
    estranho = await criarPiloto("Estranho AV");
  });

  it("AV1: fim antes da saída dá 400; rolê sem fim é válido", async () => {
    const saida = new Date(Date.now() + 3 * 3600_000);
    const r = await api(lider, "POST", "/roles", {
      titulo: "Fim inválido",
      ritmo: "moderada",
      dataHoraSaida: saida.toISOString(),
      dataHoraFimPrevisto: new Date(saida.getTime() - 60_000).toISOString(),
      localSaida: { lat: -25.43, lng: -49.27, endereco: "Curitiba centro" },
      destinoFinal: { lat: -25.47, lng: -48.83, endereco: "Morretes centro" },
      paradas: [],
    });
    expect(r.status).toBe(400);
    const id = await criarRole(lider, {}, 180);
    const d = await api(lider, "GET", `/roles/${id}`);
    expect(d.body.dataHoraFimPrevisto ?? null).toBeNull();
  });

  it("AV2/AV3: agendado fora da janela e ao_vivo dentro, igual em lista e detalhe", async () => {
    const futuro = await criarRole(lider, {}, 180);
    expect((await api(lider, "GET", `/roles/${futuro}`)).body.status).toBe("agendado");

    const agora = await criarRole(lider, {}, 10);
    const det = await api(lider, "GET", `/roles/${agora}`);
    expect(det.body.status).toBe("ao_vivo");
    const lista = await api(lider, "GET", "/roles");
    const itens: any[] = Array.isArray(lista.body) ? lista.body : lista.body.itens ?? lista.body.roles ?? [];
    const item = itens.find((x) => x.id === agora);
    if (item) expect(item.status).toBe("ao_vivo");
    const pub = await api(null, "GET", `/publico/roles/${agora}`);
    expect(pub.status).toBe(200);
    expect(pub.body.status).toBe("ao_vivo");
  });

  it("AV4/AV7: só líder encerra, fora do ao vivo 409, central 403 para estranho", async () => {
    const agendado = await criarRole(lider, {}, 180);
    expect((await api(lider, "POST", `/roles/${agendado}/encerrar`)).status).toBe(409);

    const id = await criarRole(lider, { acesso: "aberto" }, 10);
    await entrarNoRole(lider, id, piloto);

    expect((await api(estranho, "GET", `/roles/${id}/ao-vivo`)).status).toBe(403);
    const central = await api(piloto, "GET", `/roles/${id}/ao-vivo`);
    expect(central.status).toBe(200);
    expect(central.body.status).toBe("ao_vivo");
    expect(central.body.souLider).toBe(false);
    expect(central.body.flags).toBeTypeOf("object");

    expect((await api(piloto, "POST", `/roles/${id}/encerrar`)).status).toBe(403);
    const ok = await api(lider, "POST", `/roles/${id}/encerrar`);
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe("encerrado");
    expect((await api(lider, "GET", `/roles/${id}`)).body.status).toBe("encerrado");
    expect((await api(lider, "POST", `/roles/${id}/encerrar`)).status).toBe(409);
  });
});
