import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORIAS } from "../../../functions/src/lib/marketplace/categorias";
import { CHAVE_LISTA, URL_FONTE_ICONES } from "./fonte";
import { ICONES, NAO_SAO_ICONES } from "./lista";

const raiz = process.cwd();
const oficiais = new Set(
  readFileSync(path.join(raiz, "src/lib/icones/nomes-material.txt"), "utf8").split("\n").filter(Boolean),
);
const naLista = new Set<string>(ICONES);
const ignorados = new Set<string>(NAO_SAO_ICONES);

const arquivos = readdirSync(path.join(raiz, "src"), { recursive: true, encoding: "utf8" })
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.startsWith(path.join("lib", "icones")))
  .map((f) => path.join("src", f));

/** Texto entre aspas ou dentro de uma tag: é por onde o nome de um ícone chega à tela. */
const palavras = (codigo: string): string[] => [
  ...[...codigo.matchAll(/(["'`])([a-z0-9_]+)\1/g)].map((m) => m[2]),
  ...[...codigo.matchAll(/>\s*([a-z0-9_]+)\s*(?=<)/g)].map((m) => m[1]),
];

describe("SPEC 095 PF6 — fonte só com os ícones usados", () => {
  it("todo ícone do código está na lista", () => {
    const faltam = new Map<string, string>();
    for (const arquivo of arquivos) {
      for (const nome of palavras(readFileSync(path.join(raiz, arquivo), "utf8"))) {
        if (oficiais.has(nome) && !naLista.has(nome) && !ignorados.has(nome)) faltam.set(nome, arquivo);
      }
    }
    expect(Object.fromEntries(faltam)).toEqual({});
  });

  it("texto direto num elemento de ícone é um ícone conhecido e da lista", () => {
    const errados: string[] = [];
    for (const arquivo of arquivos) {
      const codigo = readFileSync(path.join(raiz, arquivo), "utf8");
      for (const m of codigo.matchAll(/material-symbols-outlined[^<>]*>\s*([a-z0-9_]+)\s*</g)) {
        if (!naLista.has(m[1])) errados.push(`${m[1]} em ${arquivo}`);
      }
    }
    expect(errados).toEqual([]);
  });

  it("categorias da loja, que vêm do servidor, têm ícone na fonte", () => {
    expect(CATEGORIAS.map((c) => c.icone).filter((i) => !naLista.has(i))).toEqual([]);
  });

  it("a lista só tem nomes oficiais, sem repetir", () => {
    expect(ICONES.filter((i) => !oficiais.has(i))).toEqual([]);
    expect(naLista.size).toBe(ICONES.length);
  });

  it("a fonte foi gerada com a lista atual e tem menos de 150 KB", () => {
    const chave = createHash("sha256").update([...ICONES].sort().join(",")).digest("hex").slice(0, 10);
    expect(chave, "rode `npm run fontes`").toBe(CHAVE_LISTA);
    expect(statSync(path.join(raiz, "public", URL_FONTE_ICONES)).size).toBeLessThan(150 * 1024);
  });

  it("o ícone tem 24 px por padrão, como no CSS do Google", () => {
    const css = readFileSync(path.join(raiz, "src/app/globals.css"), "utf8");
    const regra = css.match(/^\.material-symbols-outlined \{[^}]*\}/m)?.[0] ?? "";
    expect(regra).toMatch(/font-size: 24px;/);
  });
});
