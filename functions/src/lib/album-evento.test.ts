import {describe, expect, it} from "vitest";
import {ehFotografo} from "./organizador";
import {
  autorFicouSemAlbum,
  podeRemoverAlbum,
  primeiroDoAutor,
  ultimoAlbumEmDe,
  deveNotificarAlbum,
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

  it("notifica só na primeira publicação", () => {
    expect(deveNotificarAlbum(0, false)).toBe(true);
    expect(deveNotificarAlbum(1, false)).toBe(false);
    expect(deveNotificarAlbum(0, true)).toBe(false);
    expect(deveNotificarAlbum(2, true)).toBe(false);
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
  uid: "ana", fotografoId: null as string | null, admin: false, fotografo: false,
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
  it("fotografoId publica fora da janela", () => {
    expect(
      podePublicarAlbum({...base, fotografoId: "ana", dataEvento: diasAtras(300)}),
    ).toBe(true);
  });
  it("sem a permissão (ou pendente) não publica", () => {
    expect(podePublicarAlbum({...base, fotografo: false})).toBe(false);
    expect(ehFotografo({organizador: {status: "pendente", permissoes: ["fotografo"]}} as never)).toBe(false);
    expect(ehFotografo({organizador: {status: "aprovado", permissoes: ["fotografo"]}} as never)).toBe(true);
    expect(ehFotografo({organizador: {status: "aprovado", permissoes: []}} as never)).toBe(false);
  });
  it("remoção: autor sem permissão não remove; admin remove; fotografoId de outro não", () => {
    const album = {criadoPor: "ana"};
    const r = {uid: "ana", album, admin: false, fotografoAtivo: false, fotografoId: null};
    expect(podeRemoverAlbum(r)).toBe(false);
    expect(podeRemoverAlbum({...r, fotografoAtivo: true})).toBe(true);
    expect(podeRemoverAlbum({...r, uid: "bia", fotografoAtivo: true})).toBe(false);
    expect(podeRemoverAlbum({...r, uid: "bia", fotografoId: "bia"})).toBe(false);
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
