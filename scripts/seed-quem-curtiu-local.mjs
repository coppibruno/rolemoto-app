#!/usr/bin/env node
/**
 * Seed + checagens da lista "quem curtiu" — SÓ emuladores isolados (demo-rolemoto).
 * Uso: node scripts/seed-quem-curtiu-local.mjs <pasta-com-avatar-0,1.jpg-e-foto-1.jpg>
 * Saída: evidencias-quem-curtiu/api-checagens.md e contas.json (senha só de teste).
 */
import {readFile, writeFile, mkdir} from "node:fs/promises";
import path from "node:path";

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9109";
const STORAGE = "http://127.0.0.1:9209";
const BUCKET = "rolemoto-bc47f.firebasestorage.app";
const API = `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;
const SENHA = "teste-local-curtidas";
const IMG = process.argv[2];
const SAIDA = "evidencias-quem-curtiu";
const sufixo = Date.now().toString(36).slice(-4);
const checagens = [];

const json = async (res) => {
  const t = await res.text();
  try { return t ? JSON.parse(t) : {}; } catch { return {texto: t}; }
};
const entrar = async (email) => {
  const body = JSON.stringify({email, password: SENHA, returnSecureToken: true});
  const headers = {"Content-Type": "application/json"};
  let res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {method: "POST", headers, body});
  if (!res.ok) res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {method: "POST", headers, body});
  const d = await json(res);
  if (!d.idToken) throw new Error(JSON.stringify(d));
  return {uid: d.localId, token: d.idToken};
};
const api = async (token, metodo, caminho, body) => {
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: {"Content-Type": "application/json", Authorization: `Bearer ${token}`},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {status: res.status, json: await json(res)};
};
const checar = async (id, desc, esperado, token, metodo, caminho, body) => {
  const r = await api(token, metodo, caminho, body);
  const ok = r.status === esperado;
  checagens.push({id, desc, esperado, obtido: r.status, ok});
  console.log(`${ok ? "✅" : "❌"} [${id}] ${desc} → ${r.status}`);
  return r;
};
const conferir = (id, desc, cond, det = "") => {
  checagens.push({id, desc, esperado: "verdadeiro", obtido: String(Boolean(cond)), ok: Boolean(cond), det});
  console.log(`${cond ? "✅" : "❌"} [${id}] ${desc}${det ? ` — ${det}` : ""}`);
};
const subir = async (caminho, arquivo) => {
  const bytes = await readFile(path.join(IMG, arquivo));
  const res = await fetch(`${STORAGE}/v0/b/${BUCKET}/o?name=${encodeURIComponent(caminho)}`, {
    method: "POST", headers: {"Content-Type": "image/jpeg", Authorization: "Bearer owner"}, body: bytes,
  });
  if (!res.ok) throw new Error(`upload ${res.status}`);
  const {downloadTokens} = await json(res);
  const t = downloadTokens ? `&token=${String(downloadTokens).split(",")[0]}` : "";
  return `${STORAGE}/v0/b/${BUCKET}/o/${encodeURIComponent(caminho)}?alt=media${t}`;
};

const PESSOAS = {
  lucas: ["Lucas Lobo", "lucas", 0],
  marina: ["Marina Costa", "marina", 1],
  rafa: ["Rafael Souza", "rafa_trail", 0],
  tati: ["Tatiana Reis", "tati", 1],
  vilao: ["Vitor Bloqueado", "vitor_bloq", 0],
};

const c = {};
for (const [k, [nome, ap, av]] of Object.entries(PESSOAS)) {
  const email = `${k}.${sufixo}@teste.local`;
  const conta = await entrar(email);
  const fotoUrl = await subir(`avatars/${conta.uid}.jpg`, `avatar-${av}.jpg`);
  await api(conta.token, "POST", "/perfil", {
    nome, apelido: `${ap}_${sufixo}`, moto: "Tracer 900", tipoMoto: null,
    pilotagem: "moderada", fotoUrl, garupaFrequente: false, tipoConta: "piloto",
  });
  c[k] = {...conta, email, nome, apelido: `${ap}_${sufixo}`};
}
for (const o of ["marina", "rafa", "tati", "vilao"]) {
  await api(c.lucas.token, "POST", `/usuarios/${c[o].uid}/seguir`);
  await api(c[o].token, "POST", `/usuarios/${c.lucas.uid}/seguir`);
}

const urlFoto = await subir(`posts/${c.lucas.uid}/serra-${sufixo}.jpg`, "foto-1.jpg");
const foto = (await checar("F1", "Lucas publica uma foto", 201, c.lucas.token, "POST", "/posts",
  {fotoUrl: urlFoto, legenda: "Amanhecer na Serra da Graciosa 🌄"})).json.post;
const ATV = `/atividades/foto_${foto.id}`;
for (const k of ["rafa", "vilao", "tati", "marina"]) {
  await checar(`L-${k}`, `${k} curte a foto`, 201, c[k].token, "POST", `${ATV}/curtida`);
  await new Promise((r) => setTimeout(r, 400));
}
const antes = await checar("Q1", "Lucas (dono) vê a lista: 4 curtidas, mais recente primeiro", 200, c.lucas.token, "GET", `${ATV}/curtidas`);
conferir("Q1a", "Ordem: marina, tati, vilao, rafa",
  (antes.json.itens ?? []).map((i) => i.apelido).join(",") ===
  ["marina", "tati", "vilao_bloq".replace("vilao_bloq", "vitor_bloq"), "rafa_trail"].map((n) => `${n}_${sufixo}`).join(","),
  (antes.json.itens ?? []).map((i) => i.apelido).join(","));
await checar("Q2", "Outro piloto que vê a foto também vê a lista", 200, c.tati.token, "GET", `${ATV}/curtidas`);
await checar("Q3", "Atividade inexistente → 404", 404, c.lucas.token, "GET", "/atividades/foto_nao-existe/curtidas");
await checar("B1", "Lucas bloqueia o Vitor", 200, c.lucas.token, "POST", `/usuarios/${c.vilao.uid}/bloqueio`);
const depois = await api(c.lucas.token, "GET", `${ATV}/curtidas`);
conferir("B2", "Vitor sai da lista do Lucas (3 itens)",
  depois.status === 200 && depois.json.itens.length === 3 && !depois.json.itens.some((i) => i.uid === c.vilao.uid),
  (depois.json.itens ?? []).map((i) => i.apelido).join(","));
const doVilao = await api(c.vilao.token, "GET", `${ATV}/curtidas`);
conferir("B3", "A lista vista pelo Vitor também não traz o Lucas/bloqueio (sem 5xx)", doVilao.status < 500, `status ${doVilao.status}`);
const feed = await api(c.lucas.token, "GET", `/atividades/foto_${foto.id}`);
conferir("B4", "Contador do item segue 4 (não recalcula)", feed.json.totalCurtidas === 4, `total ${feed.json.totalCurtidas}`);
await api(c.lucas.token, "DELETE", `/usuarios/${c.vilao.uid}/bloqueio`);

await mkdir(SAIDA, {recursive: true});
await writeFile(path.join(SAIDA, "contas.json"), JSON.stringify({senha: SENHA, postId: foto.id, lucas: c.lucas.email, tati: c.tati.email, vilao: c.vilao.email, contas: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, {email: v.email, uid: v.uid, apelido: v.apelido}]))}, null, 2));
const md = ["# Checagens da API — quem curtiu", "", "| id | descrição | esperado | obtido | ok |", "|---|---|---|---|---|",
  ...checagens.map((x) => `| ${x.id} | ${x.desc} | ${x.esperado} | ${x.obtido} | ${x.ok ? "✅" : "❌"} |`)].join("\n");
await writeFile(path.join(SAIDA, "api-checagens.md"), md + "\n");
console.log(checagens.every((x) => x.ok) ? "TUDO OK" : "HÁ FALHAS");
