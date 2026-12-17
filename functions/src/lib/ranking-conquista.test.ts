import {describe, expect, it} from "vitest";
import {
  cortarRoda,
  distanciaReferenciaKm,
  montarRanking,
  type PessoaRanking,
} from "./ranking-conquista";
import {TETO_RODA_RANKING} from "../types/conquista";
import type {UsuarioConquista} from "../types/conquista";

const pessoa = (uid: string, apelido = ""): PessoaRanking => ({
  uid,
  nome: `Nome ${uid}`,
  apelido,
  fotoUrl: `https://foto/${uid}`,
});

const carimbo = (
  usuarioId: string,
  velocidadeMaxKmh: number,
  recordeEm = "2026-11-01T10:00:00.000Z",
): UsuarioConquista => ({
  id: `${usuarioId}_pino`,
  usuarioId,
  conquistaId: "pino",
  velocidadeMaxKmh,
  telemetriaId: "t",
  primeiraVezEm: recordeEm,
  recordeEm,
  createdAt: recordeEm,
  updatedAt: recordeEm,
});

describe("cortarRoda", () => {
  it("põe o token na frente e corta no teto de seguidos sem contar o próprio uid", () => {
    const seguidos = ["eu", ...Array.from({length: TETO_RODA_RANKING + 20}, (_, i) => `u${i}`)];
    const roda = cortarRoda("eu", seguidos);
    expect(roda[0]).toBe("eu");
    expect(roda).toHaveLength(TETO_RODA_RANKING + 1);
    expect(roda).toContain(`u${TETO_RODA_RANKING - 1}`);
    expect(roda).not.toContain(`u${TETO_RODA_RANKING}`);
  });

  it("ignora repetidos e vazios", () => {
    expect(cortarRoda("eu", ["a", "", "a", "b"])).toEqual(["eu", "a", "b"]);
  });
});

describe("montarRanking", () => {
  it("ordena por velocidade, depois recordeEm, depois uid", () => {
    const itens = montarRanking({
      tokenUid: "eu",
      pessoas: ["eu", "a", "b", "c", "d"].map((uid) => pessoa(uid)),
      carimbos: [
        carimbo("d", 60.04, "2026-11-02T10:00:00.000Z"),
        carimbo("c", 60, "2026-11-02T10:00:00.000Z"),
        carimbo("b", 60, "2026-11-01T10:00:00.000Z"),
        carimbo("a", 80),
        carimbo("eu", 70),
      ],
    });
    expect(itens.map((i) => [i.uid, i.posicao])).toEqual([
      ["a", 1],
      ["eu", 2],
      ["b", 3],
      ["c", 4],
      ["d", 5],
    ]);
    expect(itens[1]?.eu).toBe(true);
  });

  it("apelido vazio cai no primeiro nome", () => {
    const [linha] = montarRanking({
      tokenUid: "eu",
      pessoas: [pessoa("eu", "Zé")],
      carimbos: [],
    });
    expect(linha).toEqual({
      posicao: null,
      uid: "eu",
      apelido: "Zé",
      fotoUrl: "https://foto/eu",
      velocidadeMaxKmh: null,
      eu: true,
    });
    expect(montarRanking({tokenUid: "x", pessoas: [pessoa("x")], carimbos: []})[0]?.apelido)
      .toBe("Nome");
  });

  it("seguido sem users sai; seguindo zero com carimbo dá posição 1", () => {
    const itens = montarRanking({
      tokenUid: "eu",
      pessoas: [pessoa("eu")],
      carimbos: [carimbo("sumido", 99), carimbo("eu", 50)],
    });
    expect(itens.map((i) => [i.uid, i.posicao, i.velocidadeMaxKmh])).toEqual([
      ["eu", 1, 50],
    ]);
  });
});

const passagem = (usuarioId: string, tempoSegundos: number, velocidadeMediaKmh: number | null) => ({
  ...carimbo(usuarioId, 0),
  conquistaId: "serra",
  tempoSegundos,
  velocidadeMediaKmh,
});

/** Placar real do Container da Serra (05/12): médias do traçado de cada um. */
const serra = [
  passagem("kevin", 202, 102.8),
  passagem("tiozao", 204, 103.1),
  passagem("coppi", 222, 91.6),
  passagem("kauan", 236, 86.6),
];

describe("distanciaReferenciaKm", () => {
  it("mediana do que cada passagem mediu (média × tempo)", () => {
    // 5,768 · 5,842 · 5,649 · 5,677 km → mediana (5,677 + 5,768) / 2
    expect(distanciaReferenciaKm(serra)).toBeCloseTo(5.7225, 3);
  });

  it("ignora passagem sem média; sem nenhuma dá null", () => {
    expect(distanciaReferenciaKm([passagem("a", 200, null), passagem("b", 200, 90)]))
      .toBeCloseTo(5, 5);
    expect(distanciaReferenciaKm([passagem("a", 200, null)])).toBeNull();
  });
});

describe("montarRanking no trecho com distância de referência", () => {
  const pessoas = serra.map((c) => pessoa(c.usuarioId));

  it("menor tempo é sempre maior média", () => {
    const itens = montarRanking({
      tokenUid: "coppi",
      pessoas,
      carimbos: serra,
      tipo: "trecho",
      distanciaReferenciaKm: distanciaReferenciaKm(serra),
    });
    expect(itens.map((i) => [i.uid, i.tempoSegundos, i.velocidadeMediaKmh])).toEqual([
      ["kevin", 202, 102],
      ["tiozao", 204, 101],
      ["coppi", 222, 92.8],
      ["kauan", 236, 87.3],
    ]);
  });

  it("sem referência mantém a média do próprio traçado", () => {
    const itens = montarRanking({tokenUid: "coppi", pessoas, carimbos: serra, tipo: "trecho"});
    expect(itens.map((i) => i.velocidadeMediaKmh)).toEqual([102.8, 103.1, 91.6, 86.6]);
  });
});
