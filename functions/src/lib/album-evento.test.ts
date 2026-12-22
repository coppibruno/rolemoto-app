import {describe, expect, it} from "vitest";
import {ehFotografo} from "./organizador";
import {
  autorFicouSemAlbum,
  podeRemoverAlbum,
  primeiroDoAutor,
  ultimoAlbumEmDe,
  chaveAvisoAlbum,
  deveNotificarAlbum,
  entregaDoAlbum,
  fraseAlbum,
  podePublicarAlbum,
  TETO_ALBUNS_EVENTO,
  validarUrlAlbum,
} from "./album-evento";

describe("AF1 — álbum do fotógrafo", () => {
  it("aceita https absoluto e rejeita o resto", () => {
    expect(validarUrlAlbum("  https://photos.google.com/share/x  ")).toEqual({
      ok: true,
      url: "https://photos.google.com/share/x",
    });
    expect(validarUrlAlbum("http://photos.google.com/x").ok).toBe(false);
    expect(validarUrlAlbum("ftp://files/x").ok).toBe(false);
    expect(validarUrlAlbum("/relativo").ok).toBe(false);
    expect(validarUrlAlbum("javascript:alert(1)").ok).toBe(false);
    expect(validarUrlAlbum("").ok).toBe(false);
    expect(validarUrlAlbum(null).ok).toBe(false);
  });

  it("notifica a cada novo autor, não só no primeiro álbum do evento (AM16)", () => {
    expect(deveNotificarAlbum([], "ana")).toBe(true);
    expect(deveNotificarAlbum([{criadoPor: "bia"}], "ana")).toBe(true);
    expect(deveNotificarAlbum([{criadoPor: "ana"}], "ana")).toBe(false);
    expect(deveNotificarAlbum([{criadoPor: "bia"}, {criadoPor: "ana"}], "ana")).toBe(false);
  });

  it("push de álbum: 1 por evento, pessoa e dia; preferência desligada vai só à caixa (AM16)", () => {
    expect(entregaDoAlbum({preferenciaLigada: true, primeiroPushDoDia: true})).toBe("push");
    expect(entregaDoAlbum({preferenciaLigada: true, primeiroPushDoDia: false})).toBe("inbox");
    expect(entregaDoAlbum({preferenciaLigada: false, primeiroPushDoDia: true})).toBe("inbox");
    expect(chaveAvisoAlbum("u1", "2026-12-19")).toBe("albumpush_u1_2026-12-19");
  });

  it("monta a frase e a permissão", () => {
    expect(fraseAlbum("Lia", "Velharia")).toBe("Lia adicionou as fotos de Velharia");
    expect(fraseAlbum("", "")).toBe("Alguém adicionou as fotos de o evento");
    expect(TETO_ALBUNS_EVENTO).toBe(10);
  });
});

const AGORA = new Date("2026-12-15T12:00:00Z");
const diasAtras = (n: number) => new Date(AGORA.getTime() - n * 86400000).toISOString();
const base = {
  uid: "ana", admin: false, fotografo: false,
  dataEvento: diasAtras(1), agora: AGORA,
};

describe("FT1 — permissão de fotógrafo", () => {
  it("fotógrafo publica com 59 dias e não com 61", () => {
    expect(podePublicarAlbum({...base, fotografo: true, dataEvento: diasAtras(59)})).toBe(true);
    expect(podePublicarAlbum({...base, fotografo: true, dataEvento: diasAtras(61)})).toBe(false);
  });
  it("evento futuro vale", () => {
    expect(podePublicarAlbum({...base, fotografo: true, dataEvento: diasAtras(-10)})).toBe(true);
  });
  it("admin publica em evento de 1 ano atrás", () => {
    expect(podePublicarAlbum({...base, admin: true, dataEvento: diasAtras(365)})).toBe(true);
  });
  it("sem a permissão (ou pendente) não publica", () => {
    expect(podePublicarAlbum({...base, fotografo: false})).toBe(false);
    expect(ehFotografo({organizador: {status: "pendente", permissoes: ["fotografo"]}} as never)).toBe(false);
    expect(ehFotografo({organizador: {status: "aprovado", permissoes: ["fotografo"]}} as never)).toBe(true);
    expect(ehFotografo({organizador: {status: "aprovado", permissoes: []}} as never)).toBe(false);
  });
  it("remoção: só o autor do registro e o admin (tenha o autor o papel ou não)", () => {
    const album = {criadoPor: "ana"};
    const r = {uid: "ana", album, admin: false};
    expect(podeRemoverAlbum(r)).toBe(true);
    expect(podeRemoverAlbum({...r, uid: "bia"})).toBe(false);
    expect(podeRemoverAlbum({...r, uid: "adm", admin: true})).toBe(true);
  });
  it("autor e último álbum", () => {
    const a = [{criadoPor: "ana", createdAt: "2026-01-02"}, {criadoPor: "bia", createdAt: "2026-01-03"}];
    expect(primeiroDoAutor(a, "ana")).toBe(false);
    expect(primeiroDoAutor(a, "cris")).toBe(true);
    expect(autorFicouSemAlbum([a[1]], "ana")).toBe(true);
    expect(ultimoAlbumEmDe(a)).toBe("2026-01-03");
    expect(ultimoAlbumEmDe([])).toBeNull();
  });
});
