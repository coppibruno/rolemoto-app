#!/usr/bin/env node
/**
 * SPEC 095 PF6 — baixa do Google as fontes que o próprio site passa a servir:
 * os ícones de `src/lib/icones/lista.ts` e as fontes de texto.
 * Uso: npm run fontes
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";

const PASTA = "public/fontes";
const NAVEGADOR =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const LIMITE_ICONES = 150 * 1024;

const baixar = async (url) => {
  const resposta = await fetch(url, { headers: { "User-Agent": NAVEGADOR } });
  if (!resposta.ok) throw new Error(`${resposta.status} em ${url.slice(0, 120)}`);
  return Buffer.from(await resposta.arrayBuffer());
};
const resumo = (dado) => createHash("sha256").update(dado).digest("hex").slice(0, 10);

const lista = await readFile("src/lib/icones/lista.ts", "utf8");
const bloco = lista.slice(lista.indexOf("ICONES = ["), lista.indexOf("] as const"));
const icones = [...bloco.matchAll(/^ {2}"([a-z0-9_]+)",$/gm)].map((m) => m[1]).sort();
const chave = resumo(icones.join(","));

const arquivos = new Map();
const trazer = async (css, nome) => {
  let saida = css;
  for (const [, url] of css.matchAll(/url\((https:[^)]+)\)/g)) {
    const dados = await baixar(url);
    const arquivo = `${nome}-${resumo(dados)}.woff2`;
    arquivos.set(arquivo, dados);
    saida = saida.replaceAll(url, `/fontes/${arquivo}`);
  }
  return saida;
};

// Peso fixo em 400, o único que o app usa; tamanho óptico e preenchimento variam.
const cssIcones = String(
  await baixar(
    "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0..1,0" +
      `&icon_names=${icones.join(",")}&display=block`,
  ),
);
const faceIcones = await trazer(cssIcones.match(/@font-face \{[^}]*\}/)[0], "icones");
const urlIcones = faceIcones.match(/\/fontes\/[^)]+/)[0];
const tamanho = arquivos.get(urlIcones.split("/").pop()).length;
if (tamanho > LIMITE_ICONES) throw new Error(`Fonte de ícones com ${tamanho} bytes (limite ${LIMITE_ICONES})`);

const faceTexto = await trazer(
  String(
    await baixar(
      "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800" +
        "&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
    ),
  ),
  "texto",
);

await mkdir(PASTA, { recursive: true });
for (const antigo of await readdir(PASTA)) {
  if (/^(icones|texto)-[0-9a-f]{10}\.woff2$/.test(antigo) && !arquivos.has(antigo)) await rm(`${PASTA}/${antigo}`);
}
for (const [arquivo, dados] of arquivos) await writeFile(`${PASTA}/${arquivo}`, dados);
await writeFile(
  "src/app/fontes.css",
  `/* Gerado por scripts/gerar-fontes.mjs: não edite. */\n${faceIcones}\n\n${faceTexto.trim()}\n`,
);
await writeFile(
  "src/lib/icones/fonte.ts",
  "/** Gerado por scripts/gerar-fontes.mjs: não edite. */\n" +
    `export const URL_FONTE_ICONES = "${urlIcones}";\n` +
    `/** Resumo da lista que gerou a fonte: o teste acusa lista mudada sem gerar de novo. */\nexport const CHAVE_LISTA = "${chave}";\n`,
);
console.log(`${icones.length} ícones, ${Math.round(tamanho / 1024)} KB; ${arquivos.size} arquivos em ${PASTA}`);
