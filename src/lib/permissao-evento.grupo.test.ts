import { describe, expect, it } from "vitest";
import { clubeLideradoDe, ehLiderDeClube, podeCriarEvento } from "./permissao-evento";
import type { Usuario } from "@/types/user";

const clube = (papel: "lider" | "membro") => ({
  id: "g1", slug: "g", nome: "Grupo", sigla: "GRP", brasaoUrl: "", papel, cargo: null,
});

describe("Grupo não dá permissão de evento", () => {
  it("líder de Grupo sem permissão não cria evento, mas o clube dele é reconhecido", () => {
    const u = { grupos: [clube("lider")] } as unknown as Usuario;
    expect(clubeLideradoDe(u)?.id).toBe("g1");
    expect(ehLiderDeClube(u)).toBe(false);
    expect(podeCriarEvento(u)).toBe(false);
  });
  it("líder de Grupo com criarEvento cria", () => {
    const u = {
      grupos: [clube("lider")],
      organizador: { status: "aprovado", permissoes: ["criarEvento"] },
    } as unknown as Usuario;
    expect(podeCriarEvento(u)).toBe(true);
  });
});
