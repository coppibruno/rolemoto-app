import { describe, expect, it } from "vitest";
import { arteDeEvento, arteDeLocal, arteDeRole, arteSimples, temCapa } from "./arte-story";

const evento = {
  id: "e1",
  titulo: "Moto Fest",
  tipoLabel: "Festival",
  fotoCapaUrl: "https://cdn/capa.jpg",
  dataHoraAbertura: "2026-12-12T17:00:00.000Z",
  dataHoraEncerramento: null,
  localNome: "Parque",
  localEndereco: "Rua B, 10",
  acesso: "gratis" as const,
  cancelada: false,
};

describe("SPEC 094 CP5 — arte de story por tipo", () => {
  it("evento: blocos quando/onde e link /e/", () => {
    const a = arteDeEvento(evento, Date.parse("2026-12-06T12:00:00.000Z"));
    expect(a.blocos.map((b) => b.rotulo)).toEqual(["QUANDO", "ONDE"]);
    expect(a.link).toBe("rolemoto.com.br/e/e1");
  });

  it("evento restrito não mostra data nem lugar (sem blocos nem selo de contagem)", () => {
    const a = arteDeEvento({ ...evento, oculto: true });
    expect(a.blocos).toEqual([]);
    expect(a.chips.some((c) => c.tom === "tempo")).toBe(false);
  });

  it("rolê: quando e onde; fechado esconde os dois", () => {
    const base = {
      id: "r1",
      titulo: "Serra",
      fotoCapaUrl: "https://cdn/r.jpg",
      dataHoraSaida: "2026-12-12T11:00:00.000Z",
      localSaidaNome: "Posto",
      localSaidaEndereco: "Av. 1",
    };
    const aberto = arteDeRole(base);
    expect(aberto.blocos.map((b) => b.rotulo)).toEqual(["QUANDO", "ONDE"]);
    expect(aberto.link).toBe("rolemoto.com.br/r/r1");
    expect(arteDeRole({ ...base, saidaOculta: true }).blocos).toEqual([]);
  });

  it("local e serviço: categoria, horário e endereço, sem 'quando'", () => {
    const base = {
      id: "l1",
      nome: "Posto da Serra",
      fotoUrl: "https://cdn/l.jpg",
      endereco: "BR-470, km 12",
      categoria: "posto" as const,
      aberto24h: true,
      horarios: [],
    };
    const local = arteDeLocal(base);
    expect(local.chips[0].texto).toBe("LOCAL");
    expect(local.blocos.map((b) => b.rotulo)).toEqual(["HORÁRIO", "ONDE"]);
    expect(arteDeLocal({ ...base, servico: true }).chips[0].texto).toBe("SERVIÇO");
  });

  it("arte simples e detecção de capa", () => {
    const a = arteSimples({
      capaUrl: "x",
      titulo: "Capacete",
      chip: "Anúncio",
      linkCaminho: "m/a1",
      nomeArquivo: "capacete",
    });
    expect(a.titulo).toBe("CAPACETE");
    expect(a.blocos).toEqual([]);
    expect(temCapa("")).toBe(false);
    expect(temCapa("  ")).toBe(false);
    expect(temCapa(undefined)).toBe(false);
    expect(temCapa("https://x/y.jpg")).toBe(true);
  });
});
