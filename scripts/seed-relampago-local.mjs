#!/usr/bin/env node
/**
 * SPEC 083 — seed do Rolê relâmpago SÓ para os emuladores isolados (demo-rolemoto).
 * Nunca toca produção. Cria 3 contas (todas com 25 h, nome e foto), libera o Mapa e liga o push
 * de proximidade (E2). "Eu" segue "Amigo"; "Outro" não tem vínculo com ninguém.
 *
 *   PORTA_AUTH=9199 PORTA_API=5001 node scripts/seed-relampago-local.mjs
 */
const PROJETO = "demo-rolemoto";
const AUTH = `http://127.0.0.1:${process.env.PORTA_AUTH ?? 9109}`;
const FS = "http://127.0.0.1:8181";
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

const FOTO = "https://ui-avatars.com/api/?size=128&background=FFC400&color=1a0d00&name=";
const contas = [
  ["relampago-eu@demo.local", "Eu Relampago", "eu_relampago"],
  ["relampago-amigo@demo.local", "Amigo Relampago", "amigo_relampago"],
  ["relampago-outro@demo.local", "Outro Relampago", "outro_relampago"],
];
const us = [];
for (const [email, nome, apelido] of contas) {
  const u = await conta(email);
  const r = await api(u, "POST", "/perfil", {nome, moto: "Honda CB 500X", tipoMoto: "trail", pilotagem: "moderada"});
  if (r.status >= 300 && r.status !== 409) throw new Error(`perfil ${email}: ${r.status} ${JSON.stringify(r.json)}`);
  await gravar(`users/${u.uid}`, {
    apelido, fotoUrl: `${FOTO}${encodeURIComponent(nome)}`, createdAt: new Date(Date.now() - 25 * 3600_000),
  });
  us.push({...u, email, nome});
}
const [eu, amigo, outro] = us;
const s = await api(eu, "POST", `/usuarios/${amigo.uid}/seguir`);
console.log("eu segue amigo:", s.status);
await gravar("config/mapa", {todos: true});
await gravar("config/relampago", {pushProximidade: true});
console.log("Contas (senha", SENHA + "):");
for (const u of us) console.log(" ", u.email, u.uid);
