import { describe, expect, it } from "vitest";
import { pinoDoRelampago, ehPinoRelampago, type RelampagoMapa } from "@/lib/mapa/tipos";
import { haMinutos, restanteTexto } from "../formatar";

const AGORA = Date.parse("2026-12-14T15:00:00.000Z");
const iso = (min: number) => new Date(AGORA + min * 60000).toISOString();

describe("CardRelampago — textos de tempo", () => {
  it("há quanto tempo foi criado", () => {
    expect(haMinutos(iso(0), AGORA)).toBe("agora");
    expect(haMinutos(iso(-7), AGORA)).toBe("há 7 min");
    expect(haMinutos(iso(-75), AGORA)).toBe("há 1 h 15 min");
    expect(haMinutos(iso(-120), AGORA)).toBe("há 2 h");
  });
  it("quanto falta para acabar", () => {
    expect(restanteTexto(iso(45), AGORA)).toBe("45 min");
    expect(restanteTexto(iso(179), AGORA)).toBe("2 h 59 min");
    expect(restanteTexto(iso(-5), AGORA)).toBe("0 min");
  });
});

describe("pinoDoRelampago", () => {
  const r = { id: "abc", lat: -27.6, lng: -48.5, frase: "", criador: { nome: "Ana" } } as RelampagoMapa;
  it("vira pino sintético ao vivo, marcado como relâmpago", () => {
    const p = pinoDoRelampago(r);
    expect(p.id).toBe("relampago:abc");
    expect(p.titulo).toBe("Rolê relâmpago");
    expect(ehPinoRelampago(p)).toBe(true);
    expect(p.aoVivo).toBe(true);
  });
  it("usa a frase como título", () => {
    expect(pinoDoRelampago({ ...r, frase: "Café" }).titulo).toBe("Café");
  });
});
