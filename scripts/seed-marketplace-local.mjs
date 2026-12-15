#!/usr/bin/env node
/**
 * SPEC 084 — seed do Marketplace SÓ para os emuladores isolados (demo-rolemoto). Nunca toca produção.
 * Cria 3 contas (admin, vendedor, comprador), `config/marketplace.ativo = false` (só o admin vê)
 * e um catálogo mínimo de marcas/modelos (o real vem de `npm --prefix functions run fipe:motos`).
 *
 *   PORTA_AUTH=9199 PORTA_API=5001 node scripts/seed-marketplace-local.mjs
 *   ATIVO=1 …  liga a chave global (todos veem)
 */
const PROJETO = "demo-rolemoto";
const AUTH = `http://127.0.0.1:${process.env.PORTA_AUTH ?? 9109}`;
const FS = `http://127.0.0.1:${process.env.PORTA_FS ?? 8181}`;
const API = `http://127.0.0.1:${process.env.PORTA_API ?? 5011}/${PROJETO}/us-central1/api`;
const SENHA = "senha-123456";
const docs = `${FS}/v1/projects/${PROJETO}/databases/(default)/documents`;
const OWNER = {Authorization: "Bearer owner", "Content-Type": "application/json"};

const valor = (v) => {
  if (v === null || v === undefined) return {nullValue: null};
  if (typeof v === "boolean") return {booleanValue: v};
  if (typeof v === "number") return Number.isInteger(v) ? {integerValue: String(v)} : {doubleValue: v};
  if (typeof v === "string") return {stringValue: v};
  if (v instanceof Date) return {timestampValue: v.toISOString()};
  if (Array.isArray(v)) return {arrayValue: {values: v.map(valor)}};
  return {mapValue: {fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, valor(x)]))}};
};
const gravar = async (caminho, dados) => {
  const mask = Object.keys(dados).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const r = await fetch(`${docs}/${caminho}?${mask}`, {
    method: "PATCH", headers: OWNER, body: JSON.stringify({fields: valor(dados).mapValue.fields}),
  });
  if (!r.ok) throw new Error(`gravar ${caminho}: ${r.status} ${await r.text()}`);
};
const conta = async (email) => {
  const corpo = JSON.stringify({email, password: SENHA, returnSecureToken: true});
  const h = {"Content-Type": "application/json"};
  let r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {method: "POST", headers: h, body: corpo});
  if (!r.ok) r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {method: "POST", headers: h, body: corpo});
  const j = await r.json();
  return {uid: j.localId, token: j.idToken};
};
const api = async (u, metodo, caminho, body) => {
  const r = await fetch(`${API}${caminho}`, {
    method: metodo, headers: {"Content-Type": "application/json", Authorization: `Bearer ${u.token}`},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const t = await r.text();
  let json = {};
  try { json = t ? JSON.parse(t) : {}; } catch { json = {texto: t}; }
  return {status: r.status, json};
};

const FOTO = "https://ui-avatars.com/api/?size=128&background=FF6B00&color=fff&name=";
const contas = [
  ["mkt-admin@demo.local", "Admin Marketplace", "admin_mkt", true],
  ["mkt-vendedor@demo.local", "Vendedor Teste", "vendedor_mkt", false],
  ["mkt-comprador@demo.local", "Comprador Teste", "comprador_mkt", false],
];
const us = [];
for (const [email, nome, apelido, admin] of contas) {
  const u = await conta(email);
  const r = await api(u, "POST", "/perfil", {nome, moto: "Honda CB 500X", tipoMoto: "trail", pilotagem: "moderada"});
  if (r.status >= 300 && r.status !== 409) throw new Error(`perfil ${email}: ${r.status} ${JSON.stringify(r.json)}`);
  await gravar(`users/${u.uid}`, {
    apelido, admin, cidade: "Joinville", fotoUrl: `${FOTO}${encodeURIComponent(nome)}`,
    createdAt: new Date(Date.now() - 400 * 24 * 3600_000),
  });
  us.push({...u, email, nome});
}

await gravar("config/marketplace", {
  ativo: process.env.ATIVO === "1", limiteDiario: 5, limiteAtivos: 30, diasExpiracao: 30,
});

const marcas = [
  ["80", "Honda", 0], ["101", "Yamaha", 1], ["122", "Royal Enfield", 2], ["78", "Kawasaki", 3],
  ["65", "BMW", 4], ["6", "Amazonas", 1000], ["44", "Dafra", 1000],
];
for (const [codigo, nome, ordem] of marcas) {
  await gravar(`marketplacemarcas/fipe-${codigo}`, {fipeCodigo: codigo, nome, ordem, ativa: true});
}
const modelos = {
  "80": ["CG 160 Titan", "CG 160 Fan", "CB 500X", "Biz 125", "XRE 300", "NC 750X"],
  "101": ["Fazer 250", "MT-03", "Lander 250", "XJ6 N"],
  "122": ["Himalayan 411", "Classic 350", "Interceptor 650"],
  "78": ["Ninja 400", "Z900", "Versys 650"],
  "65": ["G 310 GS", "R 1250 GS"],
  "6": ["AME 150"],
  "44": ["Apache 150"],
};
const norm = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
for (const [codigo, lista] of Object.entries(modelos)) {
  for (const [i, nome] of lista.entries()) {
    await gravar(`marketplacemodelos/fipe-${codigo}-${i + 1}`, {
      marcaId: `fipe-${codigo}`, fipeCodigo: String(i + 1), nome, nomeNormalizado: norm(nome),
    });
  }
}

console.log("config/marketplace.ativo =", process.env.ATIVO === "1");
console.log("Contas (senha", SENHA + "):");
for (const u of us) console.log(" ", u.email, u.uid);
