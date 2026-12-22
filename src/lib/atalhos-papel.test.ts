import { describe, expect, it } from "vitest";
import type { Usuario } from "@/types/user";
import { atalhosDoPapel } from "./atalhos-papel";

const base = { admin: false, organizador: null, motoclube: null, locaisComoDono: [] } as unknown as Pick<
  Usuario,
  "admin" | "organizador" | "motoclube" | "locaisComoDono"
>;

const org = (extra: object) =>
  ({
    status: "aprovado",
    empresa: "X",
    instagram: null,
    permissoes: [],
    motivo: null,
    pedidoEm: null,
    decididoEm: null,
    decididoPor: null,
    origemLider: false,
    ...extra,
  }) as unknown as Usuario["organizador"];

describe("atalhosDoPapel", () => {
  it("sem papel: só o convite para publicar", () => {
    expect(atalhosDoPapel(base).map((a) => a.id)).toEqual(["publicar"]);
  });

  it("pendente: pedido em análise, sem convite", () => {
    const itens = atalhosDoPapel({ ...base, organizador: org({ status: "pendente" }) });
    expect(itens.map((a) => a.id)).toEqual(["pendente"]);
    expect(itens[0].sub).toBe("Resposta em até 1 hora");
  });

  it("dono de um negócio vai direto ao balcão; de vários, à lista", () => {
    const um = atalhosDoPapel({ ...base, locaisComoDono: [{ id: "l1", nome: "Café" }] });
    expect(um[0]).toMatchObject({ id: "negocio", href: "/locais/l1/balcao" });
    const varios = atalhosDoPapel({
      ...base,
      locaisComoDono: [
        { id: "l1", nome: "A" },
        { id: "l2", nome: "B" },
      ],
    });
    expect(varios[0].href).toBe("#meu-negocio");
  });

  it("organizador de evento ganha Meus eventos", () => {
    const itens = atalhosDoPapel({ ...base, organizador: org({ permissoes: ["criarEvento"] }) });
    expect(itens.map((a) => a.id)).toEqual(["eventos", "publicar"]);
  });

  it("mostra no máximo três atalhos", () => {
    const itens = atalhosDoPapel({
      ...base,
      locaisComoDono: [{ id: "l1", nome: "Café" }],
      organizador: org({ permissoes: ["criarEvento", "fotografo"], pedePermissoes: ["criarServico"] }),
    });
    expect(itens).toHaveLength(3);
    expect(itens.map((a) => a.id)).toEqual(["negocio", "eventos", "album"]);
  });

  it("admin não vê o convite para publicar", () => {
    expect(atalhosDoPapel({ ...base, admin: true }).map((a) => a.id)).toEqual(["eventos"]);
  });
});
