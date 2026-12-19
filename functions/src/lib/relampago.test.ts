import {describe, expect, it} from "vitest";
import {
  MAX_MARCADOS,
  celulasVizinhas,
  contaApta,
  destinatariosPush,
  emHorarioSilencioso,
  geohash,
  montarRelampago,
  recusaDeCriacao,
  relampagosNoRaio,
  statusRelampago,
  validarBodyCriar,
} from "./relampago";
import type {Relampago} from "../types/relampago";

const AGORA = Date.parse("2026-12-14T15:00:00.000Z"); // 12h em São Paulo
const H = 3600 * 1000;

const rel = (p: Partial<Relampago> = {}): Relampago => ({
  id: "r1",
  criadorId: "u1",
  lat: -27.6,
  lng: -48.5,
  geohash: geohash(-27.6, -48.5, 6),
  marcados: [],
  criadoEm: new Date(AGORA - H).toISOString(),
  expiraEm: new Date(AGORA + 2 * H).toISOString(),
  renovacoes: 0,
  qtdIndo: 0,
  qtdCheguei: 0,
  denuncias: 0,
  denunciantes: [],
  oculto: false,
  ...p,
});

describe("geohash", () => {
  it("bate com o valor conhecido", () => {
    expect(geohash(57.64911, 10.40744, 11)).toBe("u4pruydqqvj");
  });
  it("células vizinhas incluem a do ponto", () => {
    expect(celulasVizinhas(-27.6, -48.5)).toContain(geohash(-27.6, -48.5, 4));
  });
});

describe("validarBodyCriar", () => {
  const ok = {lat: -27.6, lng: -48.5, accuracy: 20};
  it("aceita corpo mínimo", () => {
    expect(validarBodyCriar(ok)).toMatchObject({frase: "", descricao: "", marcados: []});
  });
  it("recusa GPS impreciso (> 80 m) e sem posição", () => {
    expect(validarBodyCriar({...ok, accuracy: 81})).toHaveProperty("erro");
    expect(validarBodyCriar({lat: -27.6})).toHaveProperty("erro");
  });
  it("limita frase, descrição e marcados", () => {
    expect(validarBodyCriar({...ok, frase: "a".repeat(61)})).toHaveProperty("erro");
    expect(validarBodyCriar({...ok, descricao: "a".repeat(201)})).toHaveProperty("erro");
    const muitos = Array.from({length: MAX_MARCADOS + 1}, (_, i) => `u${i}`);
    expect(validarBodyCriar({...ok, marcados: muitos})).toHaveProperty("erro");
  });
  it("remove marcados repetidos", () => {
    const r = validarBodyCriar({...ok, marcados: ["a", "a", "b"]});
    expect(r).toMatchObject({marcados: ["a", "b"]});
  });
});

describe("statusRelampago", () => {
  it("ativo, expirado, encerrado e oculto", () => {
    expect(statusRelampago(rel(), AGORA)).toBe("ativo");
    expect(statusRelampago(rel({expiraEm: new Date(AGORA - 1).toISOString()}), AGORA)).toBe("expirado");
    expect(statusRelampago(rel({encerradoEm: new Date(AGORA).toISOString()}), AGORA)).toBe("expirado");
    expect(statusRelampago(rel({oculto: true}), AGORA)).toBe("expirado");
  });
});

describe("montarRelampago", () => {
  it("dura 3 horas e tira o criador dos marcados", () => {
    const m = montarRelampago("u1", {
      lat: -27.6, lng: -48.5, accuracy: 10, frase: "", descricao: "", marcados: ["u1", "u2"],
    }, AGORA);
    expect(Date.parse(m.expiraEm) - Date.parse(m.criadoEm)).toBe(3 * H);
    expect(m.marcados).toEqual(["u2"]);
    expect(m).not.toHaveProperty("frase");
  });
});

describe("recusaDeCriacao", () => {
  it("recusa com um ativo", () => {
    expect(recusaDeCriacao([rel()], AGORA)).toMatch(/ativo/);
  });
  it("recusa o quarto no dia", () => {
    const velho = (i: number) => rel({
      id: `x${i}`,
      criadoEm: new Date(AGORA - (i + 4) * H).toISOString(),
      expiraEm: new Date(AGORA - (i + 1) * H).toISOString(),
    });
    expect(recusaDeCriacao([velho(1), velho(2)], AGORA)).toBeNull();
    expect(recusaDeCriacao([velho(1), velho(2), velho(3)], AGORA)).toMatch(/por dia/);
  });
  it("castiga 7 dias após 2 ocultações em 30 dias", () => {
    const oculto = (dias: number) => rel({
      oculto: true,
      ocultoEm: new Date(AGORA - dias * 24 * H).toISOString(),
      criadoEm: new Date(AGORA - dias * 24 * H - 3 * H).toISOString(),
      expiraEm: new Date(AGORA - dias * 24 * H).toISOString(),
    });
    expect(recusaDeCriacao([oculto(2), oculto(10)], AGORA)).toMatch(/7 dias/);
    expect(recusaDeCriacao([oculto(8), oculto(10)], AGORA)).toBeNull();
    expect(recusaDeCriacao([oculto(2)], AGORA)).toBeNull();
  });
});

describe("contaApta", () => {
  const base = {nome: "Ana", fotoUrl: "x", createdAt: new Date(AGORA - 25 * H).toISOString()};
  it("exige 24 h, nome e foto", () => {
    expect(contaApta(base, AGORA)).toBeNull();
    expect(contaApta({...base, createdAt: new Date(AGORA - 2 * H).toISOString()}, AGORA)).toMatch(/24/);
    expect(contaApta({...base, fotoUrl: ""}, AGORA)).toMatch(/foto/);
    expect(contaApta({...base, nome: " "}, AGORA)).toMatch(/foto/);
  });
});

describe("relampagosNoRaio", () => {
  it("respeita raio e status", () => {
    const perto = rel({id: "perto"});
    const longe = rel({id: "longe", lat: -23.5, lng: -46.6});
    const morto = rel({id: "morto", oculto: true});
    const r = relampagosNoRaio([perto, longe, morto], {lat: -27.6, lng: -48.5, raioKm: 50}, AGORA);
    expect(r.map((x) => x.id)).toEqual(["perto"]);
  });
});

describe("push de proximidade", () => {
  const c = (uid: string, extra: object = {}) => ({
    uid, lat: -27.61, lng: -48.5, atualizadoEm: new Date(AGORA - H).toISOString(), ...extra,
  });
  const r = rel();
  const nada = new Set<string>();
  it("só quem está a até 15 km, com posição de até 6 h e aviso ligado", () => {
    const lista = [
      c("perto"),
      c("longe", {lat: -27.8}),
      c("velha", {atualizadoEm: new Date(AGORA - 7 * H).toISOString()}),
      c("desligou", {avisar: false}),
      c("u1"),
    ];
    expect(destinatariosPush(r, lista, nada, AGORA)).toEqual(["perto"]);
  });
  it("bloqueados não recebem", () => {
    expect(destinatariosPush(r, [c("a")], new Set(["a"]), AGORA)).toEqual([]);
  });
  it("máximo de 2 por dia e sem repetir o criador", () => {
    const hoje = "2026-12-14";
    expect(destinatariosPush(r, [c("a", {pushDia: hoje, pushQtd: 2})], nada, AGORA)).toEqual([]);
    expect(destinatariosPush(r, [c("a", {pushDia: hoje, pushQtd: 1, pushCriadores: ["u1"]})], nada, AGORA)).toEqual([]);
    expect(destinatariosPush(r, [c("a", {pushDia: hoje, pushQtd: 1, pushCriadores: ["u9"]})], nada, AGORA)).toEqual(["a"]);
    expect(destinatariosPush(r, [c("a", {pushDia: "2026-12-13", pushQtd: 2})], nada, AGORA)).toEqual(["a"]);
  });
  it("nada entre 23h e 6h", () => {
    const noite = Date.parse("2026-12-15T03:00:00.000Z"); // 0h em SP
    expect(emHorarioSilencioso(noite)).toBe(true);
    expect(emHorarioSilencioso(AGORA)).toBe(false);
    const cand = {uid: "a", lat: -27.61, lng: -48.5, atualizadoEm: new Date(noite - H).toISOString()};
    expect(destinatariosPush(r, [cand], nada, noite)).toEqual([]);
  });
});
