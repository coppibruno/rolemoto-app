import { beforeAll, describe, expect, it } from "vitest";
import { api, criarPiloto, criarRole, entrarNoRole, gravarDoc, type Usuario } from "./ambiente";

describe("SPEC 073 — SOS", () => {
  let lider: Usuario;
  let piloto: Usuario;
  let outro: Usuario;
  let estranho: Usuario;
  let roleId: string;
  let sosId: string;

  beforeAll(async () => {
    lider = await criarPiloto("Lider SOS");
    piloto = await criarPiloto("Piloto SOS");
    outro = await criarPiloto("Outro SOS");
    estranho = await criarPiloto("Estranho SOS");
    roleId = await criarRole(lider, { acesso: "aberto" }, 10);
    await entrarNoRole(lider, roleId, piloto);
    await entrarNoRole(lider, roleId, outro);
  });

  describe("com a flag ligada", () => {
    beforeAll(async () => {
      await gravarDoc("config/sos", { ativo: true, intervaloMinSeg: 120, maxPorRoleUsuario: 5, mensagemMax: 280 });
      await gravarDoc("config/comboio", { ativo: true });
      // o cache de config do servidor dura até 60 s; espera o suficiente
    });

    it("central expõe flag.sos quando ligada", async () => {
      // cache pode atrasar; tenta algumas vezes
      let flags: any;
      for (let i = 0; i < 8; i++) {
        flags = (await api(piloto, "GET", `/roles/${roleId}/ao-vivo`)).body.flags;
        if (flags?.sos) break;
        await new Promise((r) => setTimeout(r, 1000));
      }
      expect(flags.sos).toBe(true);
    });

    it("SOS3: estranho 403, tipo inválido 400, ok 201 com posição", async () => {
      expect((await api(estranho, "POST", `/roles/${roleId}/sos`, { tipo: "pane_moto" })).status).toBe(403);
      expect((await api(piloto, "POST", `/roles/${roleId}/sos`, { tipo: "marciano" })).status).toBe(400);
      const ok = await api(piloto, "POST", `/roles/${roleId}/sos`, {
        tipo: "pane_moto",
        mensagem: "  Pneu furou   na   serra  ",
        lat: -25.43,
        lng: -49.27,
      });
      expect(ok.status).toBe(201);
      expect(ok.body.reenviado).toBe(false);
      expect(ok.body.sos.mensagem).toBe("Pneu furou na serra");
      expect(ok.body.sos.status).toBe("aberto");
      sosId = ok.body.sos.id;
    });

    it("SOS3: segundo disparo em menos de 2 min dá 429", async () => {
      const r = await api(piloto, "POST", `/roles/${roleId}/sos`, { tipo: "pane_moto" });
      expect(r.status).toBe(429);
      expect(r.body.retryEmSeg).toBeGreaterThan(0);
    });

    it("SOS3: GET lista o aberto para participante; estranho 403", async () => {
      const r = await api(outro, "GET", `/roles/${roleId}/sos`);
      expect(r.status).toBe(200);
      expect(r.body.abertos.map((s: any) => s.id)).toContain(sosId);
      expect((await api(estranho, "GET", `/roles/${roleId}/sos`)).status).toBe(403);
    });

    it("SOS4: 'estou indo' é idempotente; autor não pode; estranho 403", async () => {
      expect((await api(piloto, "POST", `/sos/${sosId}/indo`)).status).toBe(400);
      expect((await api(estranho, "POST", `/sos/${sosId}/indo`)).status).toBe(403);
      const a = await api(outro, "POST", `/sos/${sosId}/indo`);
      expect(a.status).toBeLessThan(300);
      expect(a.body.criada).toBe(true);
      const b = await api(outro, "POST", `/sos/${sosId}/indo`);
      expect(b.body.criada).toBe(false);
      const det = await api(lider, "GET", `/sos/${sosId}`);
      expect(det.body.indo).toHaveLength(1);
    });

    it("SOS4: só autor ou líder resolve; idempotente; some dos abertos", async () => {
      expect((await api(outro, "POST", `/sos/${sosId}/resolver`)).status).toBe(403);
      const ok = await api(lider, "POST", `/sos/${sosId}/resolver`);
      expect(ok.status).toBe(200);
      expect(ok.body.mudou).toBe(true);
      expect((await api(lider, "POST", `/sos/${sosId}/resolver`)).body.mudou).toBe(false);
      const lista = await api(outro, "GET", `/roles/${roleId}/sos`);
      expect(lista.body.abertos.map((s: any) => s.id)).not.toContain(sosId);
      expect(lista.body.resolvidos.map((s: any) => s.id)).toContain(sosId);
    });

    it("SOS3: rolê agendado (fora do ao vivo) dá 409", async () => {
      const futuro = await criarRole(lider, { acesso: "aberto" }, 300);
      const r = await api(lider, "POST", `/roles/${futuro}/sos`, { tipo: "outro" });
      expect(r.status).toBe(409);
    });

    it("SOS8: encerrar o rolê resolve SOS abertos e apaga coordenadas", async () => {
      const id = await criarRole(lider, { acesso: "aberto" }, 10);
      await entrarNoRole(lider, id, piloto);
      const s = await api(piloto, "POST", `/roles/${id}/sos`, { tipo: "perdido", lat: -25.4, lng: -49.2 });
      expect(s.status).toBe(201);
      expect((await api(lider, "POST", `/roles/${id}/encerrar`)).status).toBe(200);
      const det = await api(lider, "GET", `/sos/${s.body.sos.id}`);
      expect(det.body.status).toBe("resolvido");
      expect(det.body.lat ?? null).toBeNull();
    });
  });

  it("SOS3: flag desligada dá 404 (após o cache expirar)", async () => {
    await gravarDoc("config/sos", { ativo: false });
    await new Promise((r) => setTimeout(r, 32_000));
    const r = await api(piloto, "POST", `/roles/${roleId}/sos`, { tipo: "pane_moto" });
    expect(r.status).toBe(404);
  }, 60_000);
});
