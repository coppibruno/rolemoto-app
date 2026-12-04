import { describe, expect, it } from "vitest";
import { formatarTempoTrecho, formatarVelocidadeConquista, fraseConquista } from "./conquistas";

describe("formatarVelocidadeConquista", () => {
  it("inteiro sem casa decimal; decimal com vírgula", () => {
    expect(formatarVelocidadeConquista(72)).toBe("72 km/h");
    expect(formatarVelocidadeConquista(72.5)).toBe("72,5 km/h");
    expect(formatarVelocidadeConquista(72.04)).toBe("72 km/h");
    expect(formatarVelocidadeConquista(0)).toBe("0 km/h");
  });
});

describe("fraseConquista", () => {
  it("primeira vez e recorde", () => {
    const base = { id: "a", nome: "Morro da Igreja", velocidadeMaxKmh: 48.3 };
    expect(fraseConquista({ ...base, novidade: "primeira" })).toBe(
      "Você conquistou Morro da Igreja",
    );
    expect(fraseConquista({ ...base, novidade: "recorde" })).toBe(
      "Recorde em Morro da Igreja: 48,3 km/h",
    );
  });
});

describe("formatarTempoTrecho", () => {
  it("m:ss abaixo de 1 h e h:mm:ss a partir de 1 h", () => {
    expect(formatarTempoTrecho(272)).toBe("4:32");
    expect(formatarTempoTrecho(59)).toBe("0:59");
    expect(formatarTempoTrecho(3872)).toBe("1:04:32");
    expect(formatarTempoTrecho(3600)).toBe("1:00:00");
  });
});

describe("fraseConquista — trecho", () => {
  it("mostra o tempo", () => {
    const base = { id: "t", nome: "Subida", velocidadeMaxKmh: 0, tipo: "trecho" as const, tempoSegundos: 272 };
    expect(fraseConquista({ ...base, novidade: "primeira" })).toBe("Primeira vez no trecho Subida: 4:32");
    expect(fraseConquista({ ...base, novidade: "recorde" })).toBe("Novo recorde no trecho Subida: 4:32");
  });
});
