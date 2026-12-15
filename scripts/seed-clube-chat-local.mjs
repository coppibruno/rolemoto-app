#!/usr/bin/env node
/** Seed da SPEC 086 — SÓ emuladores (demo-rolemoto, firebase.celular.json). */
const AUTH = "http://127.0.0.1:9199";
const API = "http://127.0.0.1:5001/demo-rolemoto/us-central1/api";
const SENHA = "teste-local-086";
const j = async (r) => { const t = await r.text(); try { return t ? JSON.parse(t) : {}; } catch { return {t}; } };
const entrar = async (email) => {
  const h = {"Content-Type": "application/json"};
  const b = JSON.stringify({email, password: SENHA, returnSecureToken: true});
  let r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {method: "POST", headers: h, body: b});
  if (!r.ok) r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {method: "POST", headers: h, body: b});
  const d = await j(r); return {uid: d.localId, token: d.idToken};
};
const api = async (t, m, p, body) => {
  const r = await fetch(API + p, {method: m, headers: {"Content-Type": "application/json", Authorization: `Bearer ${t}`}, body: body === undefined ? undefined : JSON.stringify(body)});
  const d = await j(r); console.log(m, p, r.status, r.ok ? "" : JSON.stringify(d)); return d;
};
const mk = async (email, nome, apelido) => {
  const c = await entrar(email);
  await api(c.token, "POST", "/perfil", {nome, apelido, moto: "MT-07", tipoMoto: null, pilotagem: "moderada", fotoUrl: "", garupaFrequente: false, tipoConta: "piloto"});
  return c;
};
const lider = await mk("lider86@teste.local", "Lucas Lider", "lucas_lider");
const membro = await mk("membro86@teste.local", "Marina Membro", "marina_membro");
const g = await api(lider.token, "POST", "/motoclubes", {tipo: "grupo", nome: "Trilheiros do Sul", sigla: "TRIL", descricao: "Grupo de teste da SPEC 086", cidade: "Curitiba", uf: "PR", anoFundacao: 2020});
console.log("grupo", JSON.stringify(g).slice(0, 300));
console.log("EMAILS lider86@teste.local / membro86@teste.local senha", SENHA);
const id = g.id ?? g.clube?.id ?? g.slug;
if (id) {
  await api(membro.token, "POST", `/motoclubes/${id}/solicitacoes`, {mensagem: "Quero participar!"}).catch(() => {});
}
