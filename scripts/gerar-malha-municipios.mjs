#!/usr/bin/env node
/**
 * SPEC 082 (E2) — gera a malha simplificada dos municípios de SC/PR/RS a partir da API de malhas
 * do IBGE (https://servicodados.ibge.gov.br/api/v3/malhas). Saída (mesmo arquivo nos dois lugares):
 *   functions/data/municipios-sul.json  (cálculo no servidor)
 *   public/mapa/municipios-sul.json     (desenho e pôster no front)
 *
 * Formato: { totais: {SC:295,...}, m: [[codigoIbge, uf, minLng, minLat, maxLng, maxLat, poligonos, nome]] }
 * `poligonos` = lista de polígonos; cada polígono = lista de anéis; cada anel = [lng,lat,lng,lat,...]
 * (3 casas decimais ≈ 100 m). Anéis internos (buracos) entram no teste par-ímpar.
 *
 *   node scripts/gerar-malha-municipios.mjs
 */
import {mkdir, writeFile} from "node:fs/promises";

const UFS = {41: "PR", 42: "SC", 43: "RS"};
const arred = (n) => Math.round(n * 1000) / 1000;

const anel = (pts) => {
  const out = [];
  let ult = null;
  for (const [lng, lat] of pts) {
    const par = `${arred(lng)},${arred(lat)}`;
    if (par === ult) continue;
    ult = par;
    out.push(arred(lng), arred(lat));
  }
  return out;
};

const m = [];
const totais = {};
for (const [cod, uf] of Object.entries(UFS)) {
  const url = `https://servicodados.ibge.gov.br/api/v3/malhas/estados/${cod}?intrarregiao=municipio&qualidade=minima&formato=application/vnd.geo+json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`IBGE ${uf}: ${res.status}`);
  const geo = await res.json();
  const resNomes = await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${cod}/municipios`);
  if (!resNomes.ok) throw new Error(`IBGE nomes ${uf}: ${resNomes.status}`);
  const nomes = new Map((await resNomes.json()).map((n) => [String(n.id), n.nome]));
  totais[uf] = geo.features.length;
  for (const f of geo.features) {
    const g = f.geometry;
    const poligonos = (g.type === "Polygon" ? [g.coordinates] : g.coordinates)
      .map((p) => p.map(anel).filter((a) => a.length >= 6))
      .filter((p) => p.length > 0);
    let minLng = 180, minLat = 90, maxLng = -180, maxLat = -90;
    for (const p of poligonos) for (const a of p) for (let i = 0; i < a.length; i += 2) {
      minLng = Math.min(minLng, a[i]); maxLng = Math.max(maxLng, a[i]);
      minLat = Math.min(minLat, a[i + 1]); maxLat = Math.max(maxLat, a[i + 1]);
    }
    m.push([f.properties.codarea, uf, minLng, minLat, maxLng, maxLat, poligonos, nomes.get(f.properties.codarea) ?? ""]);
  }
}
const json = JSON.stringify({totais, m});
for (const destino of ["functions/data/municipios-sul.json", "public/mapa/municipios-sul.json"]) {
  await mkdir(destino.split("/").slice(0, -1).join("/"), {recursive: true});
  await writeFile(destino, json);
}
console.log(`${m.length} municípios, ${(json.length / 1024).toFixed(0)} KB`, totais);
