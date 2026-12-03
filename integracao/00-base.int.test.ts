import { describe, expect, it } from "vitest";
import { api, criarPiloto, criarRole, entrarNoRole } from "./ambiente";

describe("base: emulador de pé", () => {
  it("cria piloto, rolê e participação", async () => {
    const lider = await criarPiloto("Lider Base");
    const piloto = await criarPiloto("Piloto Base");
    const roleId = await criarRole(lider, { acesso: "aberto" });
    await entrarNoRole(lider, roleId, piloto);
    const r = await api(piloto, "GET", `/roles/${roleId}`);
    expect(r.status).toBe(200);
    expect(r.body.id ?? r.body.role?.id).toBe(roleId);
  });
});
