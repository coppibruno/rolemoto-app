#!/usr/bin/env node
/**
 * SPEC 090 — gera functions/data/regioes-mundo.json a partir do Natural Earth 10m (domínio público).
 *
 * Entradas (GeoJSON do repositório nvkelso/natural-earth-vector):
 *   ne_10m_admin_1_states_provinces.geojson  — estados/províncias/departamentos
 *   ne_10m_admin_0_countries_bra.geojson     — países com o ponto de vista do Brasil (POV BRA)
 *
 *   node scripts/gerar-malha-mundo.mjs <pasta-com-os-geojson>
 *
 * Regras:
 *  - Um registro por estado: [codigo ISO 3166-2, pais ISO alfa-2, bbox, poligonos].
 *  - País sem admin-1 (microestados) entra como "estado" com codigo === pais.
 *  - Fronteiras disputadas seguem o POV do Brasil (Q3). O admin-1 do Natural Earth não tem POV;
 *    as exceções estão em REDIRECIONA_PAIS (ex.: Malvinas → Argentina).
 *  - Simplificação Douglas-Peucker (~1 km) e 4 casas decimais; ao passar do teto de tamanho,
 *    a tolerância sobe fora da América Latina.
 *  - Também grava a grade 1°×1° (célula → índices dos estados) para o ponto não varrer 4.500 regiões.
 */
import {readFile, writeFile, mkdir} from "node:fs/promises";
import {join} from "node:path";

const pasta = process.argv[2];
if (!pasta) throw new Error("uso: node scripts/gerar-malha-mundo.mjs <pasta-com-os-geojson>");

const TOL_LATAM = 0.008;
const TOL_RESTO = 0.02;
const TETO_BYTES = 6 * 1024 * 1024;

/** [lng,lat] aproximado da América Latina (México ao Cabo Horn, incluindo Caribe). */
const naLatam = (minLng, minLat, maxLng, maxLat) =>
  maxLng > -120 && minLng < -30 && maxLat > -60 && minLat < 33;

/** Admin-1 de territórios que o POV do Brasil atribui a outro país. */
const REDIRECIONA_PAIS = {
  FK: {pais: "AR", codigo: "AR-FK", nome: "Ilhas Malvinas"},
};

/** Correções de nome pt-BR quando `name_pt` falta ou vem em inglês. */
const NOMES_PT = {
  "AR-FK": "Ilhas Malvinas",
};

const arred = (n) => Math.round(n * 1e4) / 1e4;

const distSeg = (p, a, b) => {
  let x = a[0];
  let y = a[1];
  let dx = b[0] - x;
  let dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = b[0];
      y = b[1];
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = p[0] - x;
  dy = p[1] - y;
  return dx * dx + dy * dy;
};

/** Douglas-Peucker iterativo (anéis do mundo têm dezenas de milhares de pontos). */
const simplificar = (pts, tol) => {
  if (pts.length <= 4) return pts;
  const t2 = tol * tol;
  const manter = new Uint8Array(pts.length);
  manter[0] = manter[pts.length - 1] = 1;
  const pilha = [[0, pts.length - 1]];
  while (pilha.length) {
    const [ini, fim] = pilha.pop();
    let maior = 0;
    let idx = -1;
    for (let i = ini + 1; i < fim; i++) {
      const d = distSeg(pts[i], pts[ini], pts[fim]);
      if (d > maior) {
        maior = d;
        idx = i;
      }
    }
    if (maior > t2 && idx > 0) {
      manter[idx] = 1;
      pilha.push([ini, idx], [idx, fim]);
    }
  }
  return pts.filter((_, i) => manter[i]);
};

const anel = (pts, tol) => {
  const s = simplificar(pts, tol);
  const out = [];
  let ult = "";
  for (const [lng, lat] of s) {
    const par = `${arred(lng)},${arred(lat)}`;
    if (par === ult) continue;
    ult = par;
    out.push(arred(lng), arred(lat));
  }
  return out;
};

const poligonosDe = (geom, tol) =>
  (geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates)
    .map((p) => p.map((a) => anel(a, tol)).filter((a) => a.length >= 8))
    .filter((p) => p.length > 0 && p[0].length >= 8);

const bboxDe = (poligonos) => {
  let minLng = 180, minLat = 90, maxLng = -180, maxLat = -90;
  for (const p of poligonos) for (const a of p) {
    for (let i = 0; i < a.length; i += 2) {
      minLng = Math.min(minLng, a[i]); maxLng = Math.max(maxLng, a[i]);
      minLat = Math.min(minLat, a[i + 1]); maxLat = Math.max(maxLat, a[i + 1]);
    }
  }
  return [minLng, minLat, maxLng, maxLat];
};

const ler = async (nome) => JSON.parse(await readFile(join(pasta, nome), "utf8"));
const adm1 = await ler("ne_10m_admin_1_states_provinces.geojson");
const adm0 = await ler("ne_10m_admin_0_countries_bra.geojson");

const iso2Pais = (p) => {
  const v = p.ISO_A2_EH && p.ISO_A2_EH !== "-99" ? p.ISO_A2_EH : p.ISO_A2;
  return v && v !== "-99" ? v : null;
};

const gerar = (tolLatam, tolResto) => {
  /** codigo → {pais, nome, geoms[]} (junta partes com o mesmo código) */
  const regioes = new Map();
  const add = (codigo, pais, nome, geom) => {
    const r = regioes.get(codigo) ?? {pais, nome, geoms: []};
    r.geoms.push(geom);
    if (!r.nome && nome) r.nome = nome;
    regioes.set(codigo, r);
  };
  const paisesComAdmin1 = new Set();
  for (const f of adm1.features) {
    const p = f.properties;
    let pais = p.iso_a2 && p.iso_a2 !== "-99" ? p.iso_a2 : null;
    let codigo = p.iso_3166_2 && !p.iso_3166_2.includes("~") ? p.iso_3166_2 : null;
    let nome = p.name_pt || p.name;
    if (pais && REDIRECIONA_PAIS[pais]) {
      const r = REDIRECIONA_PAIS[pais];
      pais = r.pais;
      codigo = r.codigo;
      nome = r.nome;
    }
    if (!pais) continue;
    if (!codigo) codigo = String(p.adm1_code ?? "").replace(/^([A-Z]{3})/, pais + "-");
    if (!codigo) continue;
    paisesComAdmin1.add(pais);
    add(codigo, pais, NOMES_PT[codigo] ?? nome, f.geometry);
  }
  const nomesPaises = {};
  for (const f of adm0.features) {
    const p = f.properties;
    const pais = iso2Pais(p);
    if (!pais || REDIRECIONA_PAIS[pais]) continue; // POV Brasil: ex. Malvinas já foram para AR
    nomesPaises[pais] = p.NAME_PT || p.NAME;
    if (!paisesComAdmin1.has(pais)) add(pais, pais, p.NAME_PT || p.NAME, f.geometry);
  }
  const estados = [];
  const nomes = {...nomesPaises};
  const grade = {};
  for (const [codigo, r] of regioes) {
    const poligonos = [];
    for (const g of r.geoms) {
      const brutos = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
      for (const poly of brutos) {
        const b = bboxDe([poly.map((a) => a.flat())]);
        const tol = naLatam(...b) ? tolLatam : tolResto;
        poligonos.push(...poligonosDe({type: "Polygon", coordinates: poly}, tol));
      }
    }
    if (poligonos.length === 0) continue;
    const bbox = bboxDe(poligonos);
    const idx = estados.length;
    estados.push([codigo, r.pais, ...bbox.map(arred), poligonos]);
    nomes[codigo] = r.nome || codigo;
    // Grade: células tocadas pelo bbox de cada polígono (mais justo que o bbox do estado).
    for (const poly of poligonos) {
      const [x0, y0, x1, y1] = bboxDe([poly]);
      for (let x = Math.floor(x0); x <= Math.floor(x1); x++) {
        for (let y = Math.floor(y0); y <= Math.floor(y1); y++) {
          const k = `${x},${y}`;
          const lista = (grade[k] ??= []);
          if (lista[lista.length - 1] !== idx) lista.push(idx);
        }
      }
    }
  }
  return JSON.stringify({estados, nomes, grade});
};

let tolResto = TOL_RESTO;
let json = gerar(TOL_LATAM, tolResto);
while (Buffer.byteLength(json) > TETO_BYTES && tolResto < 0.2) {
  tolResto *= 1.5;
  json = gerar(TOL_LATAM, tolResto);
}
await mkdir("functions/data", {recursive: true});
await writeFile("functions/data/regioes-mundo.json", json);
const total = JSON.parse(json);
console.log(
  `${total.estados.length} regiões, ${(Buffer.byteLength(json) / 1024 / 1024).toFixed(2)} MB, ` +
    `tolerância fora da América Latina ${tolResto.toFixed(3)}°`,
);
