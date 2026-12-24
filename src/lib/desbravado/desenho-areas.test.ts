import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { RegiaoExterior } from "@/types/ranking-publico";
import type { Malha } from "./desbravado";
import { desenharAreasRodadas, posicionarNomes } from "./desenho-areas";

type Estado = [string, string, number, number, number, number, number[][][]];
const malha = JSON.parse(readFileSync("public/mapa/municipios-brasil.json", "utf8")) as Malha;
const mundo = JSON.parse(readFileSync("functions/data/regioes-mundo.json", "utf8")) as {
  estados: Estado[];
  nomes: Record<string, string>;
};

describe("desenharAreasRodadas", () => {
  it("província vizinha não esconde o nome da cidade (Foz do Iguaçu x Alto Paraná)", () => {
    const cidades = [
      "PR-Foz do Iguaçu", "PR-Curitiba", "PR-Ponta Grossa", "PR-Palmeira", "PR-Cerro Azul",
      "PR-Morretes", "PR-Guaratuba", "SP-Apiaí", "SP-Ribeira", "SC-Blumenau",
    ];
    const municipios = malha.m.filter((m) => cidades.includes(`${m[1]}-${m[7]}`)).map((m) => m[0]);
    const exterior: RegiaoExterior[] = mundo.estados
      .filter((e) => ["AR-N", "PY-10"].includes(e[0]))
      .map((e) => ({
        codigo: e[0],
        nome: mundo.nomes[e[0]],
        pais: mundo.nomes[e[1]],
        caixa: [e[2], e[3], e[4], e[5]],
        contornos: e[6].map((p) => p[0]),
      }));
    const desenho = desenharAreasRodadas(malha, municipios, exterior);
    const nomes = posicionarNomes(desenho!.candidatos, desenho!.inicial).map((r) => r.nome);
    expect(nomes).toEqual(expect.arrayContaining(["Foz do Iguaçu", "Alto Paraná", "Misiones"]));
  });

  it("sem nenhuma área não desenha nada", () => {
    expect(desenharAreasRodadas(malha, [])).toBeNull();
  });
});

describe("fundo do estado na malha real", () => {
  it("o PR sai num contorno só, sem riscos soltos", () => {
    const curitiba = malha.m.filter((m) => m[7] === "Curitiba").map((m) => m[0]);
    expect(desenharAreasRodadas(malha, curitiba)?.caminhoFundo.match(/M/g)).toHaveLength(1);
  });
});
