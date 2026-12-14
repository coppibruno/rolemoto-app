#!/usr/bin/env node
/**
 * SPEC 082 — confere se a coordenada de cada monumento Rota Biker cai na cidade informada
 * (reverse geocoding no Nominatim, 1 consulta por segundo). Só leitura.
 *   node scripts/validar-rota-biker.mjs
 */
import {readFile} from "node:fs/promises";

const {monumentos} = JSON.parse(await readFile(new URL("./dados/rota-biker.json", import.meta.url), "utf8"));
const sem = (t) => (t ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
let divergentes = 0;
for (const m of monumentos.filter((x) => x.lat !== null)) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=pt-BR&lat=${m.lat}&lon=${m.lng}`;
  const r = await fetch(url, {headers: {"User-Agent": "rolemoto-validacao-dados/1.0"}});
  const j = await r.json();
  const a = j.address ?? {};
  const achada = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? "";
  const cidade = sem(m.cidade.replace(/\(.*\)/, ""));
  const bate = sem(achada).includes(cidade) || cidade.includes(sem(achada)) || sem(JSON.stringify(a)).includes(cidade);
  if (!bate) divergentes += 1;
  console.log(`${bate ? "ok  " : "DIVERGE"} #${String(m.numero).padStart(2, "0")} ${m.nome} | esperado: ${m.cidade}/${m.uf} | achado: ${achada} ${a.state ?? ""}`);
  await new Promise((res) => setTimeout(res, 1100));
}
console.log(`${divergentes} divergência(s)`);
