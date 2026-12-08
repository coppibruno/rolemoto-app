#!/usr/bin/env node
/**
 * Seed das evidências de "Comprar ingresso" / "Já tenho ingresso" — SÓ para os
 * emuladores isolados (`npm run emulators:local`, projeto demo-rolemoto).
 * Nunca toca produção.
 *
 * Cria um admin e um piloto, um evento COM ingresso (Moto Fest Pomerode) e um
 * evento GRÁTIS de controle (Encontro no Posto), ambos daqui a 3 dias.
 *
 *   node scripts/seed-ingresso-local.mjs
 *
 * Front: preview "next-dev-isolado" (localhost:3001), entrar com piloto@ingresso.local.
 */
import {readFile} from "node:fs/promises";

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9109";
const FIRESTORE = "http://127.0.0.1:8181";
const STORAGE = "http://127.0.0.1:9209";
const BUCKET = "rolemoto-bc47f.firebasestorage.app";
const API = `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;
const SENHA_TESTE = "teste-local-ingresso";

const json = async (res) => {
  const texto = await res.text();
  try {
    return texto ? JSON.parse(texto) : {};
  } catch {
    return {texto};
  }
};

const entrar = async (email) => {
  const corpo = JSON.stringify({email, password: SENHA_TESTE, returnSecureToken: true});
  const headers = {"Content-Type": "application/json"};
  let res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {
    method: "POST", headers, body: corpo,
  });
  if (!res.ok) {
    res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
      method: "POST", headers, body: corpo,
    });
  }
  const dados = await json(res);
  if (!dados.idToken) throw new Error(`Falha no login de ${email}: ${JSON.stringify(dados)}`);
  return {uid: dados.localId, token: dados.idToken};
};

const api = async (token, metodo, caminho, body) => {
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: {"Content-Type": "application/json", Authorization: `Bearer ${token}`},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {status: res.status, json: await json(res)};
};

const marcarAdmin = async (uid) => {
  const url = `${FIRESTORE}/v1/projects/${PROJETO}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=admin`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: {"Content-Type": "application/json", Authorization: "Bearer owner"},
    body: JSON.stringify({fields: {admin: {booleanValue: true}}}),
  });
  if (!res.ok) throw new Error(`Falha ao marcar admin: ${res.status}`);
};

const subirCapa = async (caminho) => {
  const bytes = await readFile("public/logo-rolemoto.jpeg");
  const res = await fetch(`${STORAGE}/v0/b/${BUCKET}/o?name=${encodeURIComponent(caminho)}`, {
    method: "POST",
    headers: {"Content-Type": "image/jpeg", Authorization: "Bearer owner"},
    body: bytes,
  });
  if (!res.ok) throw new Error(`Upload ${caminho}: ${res.status}`);
  const {downloadTokens} = await json(res);
  const token = downloadTokens ? `&token=${String(downloadTokens).split(",")[0]}` : "";
  return `${STORAGE}/v0/b/${BUCKET}/o/${encodeURIComponent(caminho)}?alt=media${token}`;
};

const perfil = async (conta, nome, apelido) => {
  const r = await api(conta.token, "POST", "/perfil", {
    nome, apelido, moto: "Z900", tipoMoto: null, pilotagem: "moderada",
    garupaFrequente: false, tipoConta: "piloto",
  });
  if (![201, 409].includes(r.status)) throw new Error(`Perfil ${apelido}: ${r.status} ${JSON.stringify(r.json)}`);
};

const daquiDias = (dias, hora) => {
  const d = new Date(Date.now() + dias * 86_400_000);
  d.setUTCHours(hora + 3, 0, 0, 0); // hora de Brasília
  return d.toISOString();
};

const principal = async () => {
  const admin = await entrar("admin@ingresso.local");
  const piloto = await entrar("piloto@ingresso.local");
  await perfil(admin, "Admin Ingresso", "admin_ingresso");
  await perfil(piloto, "Piloto Teste", "piloto_teste");
  await marcarAdmin(admin.uid);

  const capa = await subirCapa(`eventos/${admin.uid}/capa-ingresso.jpg`);
  const base = {
    tipo: "moto_point",
    atracoes: ["musica_ao_vivo"],
    fotoCapaUrl: capa,
    informacoes: "",
    dataHoraAbertura: daquiDias(3, 12),
    dataHoraEncerramento: daquiDias(3, 23),
  };
  const local = {lat: -26.9905, lng: -49.0710, endereco: "Rua XV de Novembro, Pomerode - SC", nome: ""};

  const comIngresso = await api(admin.token, "POST", "/eventos", {
    ...base, titulo: "Moto Fest Pomerode", local, acesso: "ingresso",
    linkIngresso: "https://example.com/ingressos/moto-fest-pomerode",
  });
  const gratis = await api(admin.token, "POST", "/eventos", {
    ...base, titulo: "Encontro no Posto", local: {...local, endereco: "Rod. SC-418, Pomerode - SC"},
    acesso: "gratis", linkIngresso: null,
  });
  for (const [nome, r] of [["ingresso", comIngresso], ["grátis", gratis]]) {
    if (r.status !== 201) throw new Error(`Evento ${nome}: ${r.status} ${JSON.stringify(r.json)}`);
  }
  console.log("Evento com ingresso:", comIngresso.json.id);
  console.log("Evento grátis:", gratis.json.id);
  console.log(`Entrar com piloto@ingresso.local / ${SENHA_TESTE}`);
};

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
