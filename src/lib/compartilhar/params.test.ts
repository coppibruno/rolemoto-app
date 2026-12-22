import { describe, expect, it } from "vitest";
import { paramsAnuncio, paramsEvento, paramsLocal, paramsMotoclube, paramsRole } from "./params";
import { temImagem } from "./tipos";

const ORIGEM = "https://www.rolemoto.com.br";

describe("SPEC 094 — parâmetros da folha por tipo", () => {
  const role = {
    id: "r1",
    titulo: "Serra",
    dataHoraSaida: "2026-12-12T11:00:00.000Z",
    localSaidaEndereco: "Av. 1",
    localSaidaNome: "Posto",
  };

  it("rolê: link /r/, texto padrão e arte só com capa", () => {
    const sem = paramsRole(role);
    expect(sem.url).toBe(`${ORIGEM}/r/r1`);
    expect(sem.texto.split("\n")[0]).toBe("🏍️ Serra");
    expect(temImagem(sem)).toBe(false);
    expect(temImagem(paramsRole({ ...role, fotoCapaUrl: "https://c/x.jpg" }))).toBe(true);
  });

  it("evento: 🎪, conta compartilhamento no próprio evento e esconde lugar se restrito", () => {
    const base = {
      id: "e1",
      titulo: "Fest",
      dataHoraAbertura: "2026-12-12T17:00:00.000Z",
      dataHoraEncerramento: null,
      localNome: "Parque",
      localEndereco: "Rua B",
      fotoCapaUrl: "https://c/e.jpg",
    };
    const p = paramsEvento(base);
    expect(p.eventoId).toBe("e1");
    expect(p.texto.split("\n")[0]).toBe("🎪 Fest");
    expect(p.arte?.blocos).toHaveLength(2);
    const r = paramsEvento({ ...base, oculto: true });
    expect(r.texto).not.toContain("Parque");
    expect(r.arte?.blocos).toEqual([]);
  });

  it("serviço usa a página /l/ e o emoji 🛠️", () => {
    const p = paramsLocal(
      { id: "s1", nome: "Oficina", endereco: "Rua 1", categoria: "posto", aberto24h: false, horarios: [] },
      true,
    );
    expect(p.tipo).toBe("servico");
    expect(p.url).toBe(`${ORIGEM}/l/s1`);
    expect(p.texto.split("\n")[0]).toBe("🛠️ Oficina");
  });

  it("motoclube e anúncio", () => {
    const c = paramsMotoclube({ id: "c1", slug: "redline", nome: "Redline", cidade: "Joinville" });
    expect(c.url).toBe(`${ORIGEM}/motoclubes/redline`);
    expect(c.texto).toContain("📍 Joinville");
    const a = paramsAnuncio({ id: "a1", titulo: "Capacete", preco: "R$ 500", fotoUrl: "https://c/a.jpg" });
    expect(a.url).toBe(`${ORIGEM}/m/a1`);
    expect(a.texto).toContain("💰 R$ 500");
    expect(temImagem(a)).toBe(true);
  });
});
