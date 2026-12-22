import { describe, expect, it } from "vitest";
import {
  EMOJI_TIPO,
  textoCompartilhar,
  textoDesbravado,
  textoTelemetria,
} from "./texto-compartilhar";

const URL_X = "https://www.rolemoto.com.br/x/abc";

describe("SPEC 094 CP3 — texto padrão de compartilhar", () => {
  it("um emoji por tipo", () => {
    expect(EMOJI_TIPO).toEqual({
      role: "🏍️",
      evento: "🎪",
      local: "📍",
      servico: "🛠️",
      motoclube: "🏍️",
      anuncio: "🛒",
    });
  });

  it("local: categoria, horário e endereço, sem 'quando' (migrado do convite-local)", () => {
    const dados = {
      nome: "Posto da Serra",
      endereco: "BR-470, km 12",
      categoria: "posto" as const,
      aberto24h: true,
      horarios: [],
    };
    expect(textoCompartilhar("local", dados, URL_X)).toBe(
      [
        "📍 Posto da Serra",
        "🏷️ Pit Stop Oficial",
        "🕐 Aberto 24 horas",
        "📫 BR-470, km 12",
        "",
        "Abre o convite:",
        URL_X,
      ].join("\n"),
    );
  });

  it("serviço usa 🛠️ e o mesmo molde do local", () => {
    const texto = textoCompartilhar(
      "servico",
      { nome: "Oficina do Zé", endereco: "Rua A, 1", categoria: "posto", aberto24h: false, horarios: [] },
      URL_X,
    );
    expect(texto.split("\n")[0]).toBe("🛠️ Oficina do Zé");
    expect(texto).toContain("📫 Rua A, 1");
    expect(texto.endsWith(`Abre o convite:\n${URL_X}`)).toBe(true);
  });

  it("rolê: 🏍️, quando e onde; fechado esconde a hora", () => {
    const dados = {
      titulo: "Serra do Rio do Rastro",
      dataHoraSaida: "2026-12-12T11:00:00.000Z",
      localSaidaEndereco: "Av. Brasil, 100",
      localSaidaNome: "Posto Graal",
    };
    const aberto = textoCompartilhar("role", dados, URL_X).split("\n");
    expect(aberto[0]).toBe("🏍️ Serra do Rio do Rastro");
    expect(aberto[1]).toMatch(/^📅 .+Encontro às \d{2}:\d{2}h$/);
    expect(aberto[2]).toBe("📍 Posto Graal");
    expect(aberto.slice(-3)).toEqual(["", "Abre o convite:", URL_X]);
    const fechado = textoCompartilhar("role", { ...dados, saidaOculta: true }, URL_X);
    expect(fechado).not.toMatch(/\d{2}:\d{2}h/);
  });

  it("evento: 🎪 com período e local; restrito não mostra o lugar", () => {
    const dados = {
      titulo: "Moto Fest",
      dataHoraAbertura: "2026-12-12T11:00:00.000Z",
      dataHoraEncerramento: null,
      localNome: "Parque",
      localEndereco: "Rua B",
    };
    const livre = textoCompartilhar("evento", dados, URL_X).split("\n");
    expect(livre[0]).toBe("🎪 Moto Fest");
    expect(livre[2]).toBe("📍 Parque");
    const restrito = textoCompartilhar("evento", { ...dados, oculto: true }, URL_X);
    expect(restrito).not.toContain("Parque");
    expect(restrito).not.toContain("📍");
  });

  it("motoclube mostra a cidade; anúncio troca o 'quando' pelo preço", () => {
    expect(textoCompartilhar("motoclube", { nome: "Redline", cidade: "Joinville, SC" }, URL_X)).toBe(
      ["🏍️ Redline", "📍 Joinville, SC", "", "Abre o convite:", URL_X].join("\n"),
    );
    expect(textoCompartilhar("motoclube", { nome: "Redline" }, URL_X)).toBe(
      ["🏍️ Redline", "", "Abre o convite:", URL_X].join("\n"),
    );
    expect(textoCompartilhar("anuncio", { titulo: "Capacete", preco: "R$ 500" }, URL_X)).toBe(
      ["🛒 Capacete", "💰 R$ 500", "", "Abre o convite:", URL_X].join("\n"),
    );
  });

  it("telemetria e desbravado (CP7)", () => {
    expect(textoTelemetria({ nome: "Serra", km: "80 km", tempo: "1h 20min" }, URL_X)).toBe(
      ["🏍️ Serra", "📏 80 km · ⏱️ 1h 20min", "", "Rolê gravado no Rolê Moto", URL_X].join("\n"),
    );
    expect(textoDesbravado("12 cidades · 800 km · 2 estados", URL_X)).toBe(
      [
        "🗺️ Onde já rodei",
        "📍 12 cidades · 800 km · 2 estados",
        "",
        "Conheça o Rolê Moto",
        URL_X,
      ].join("\n"),
    );
  });
});
