#!/usr/bin/env node
/**
 * SPEC 082 — seed do Mapa SÓ para os emuladores isolados (demo-rolemoto).
 * Nunca toca produção. Cria em Florianópolis/SC: um líder, um visitante,
 * rolês (aberto, ao vivo, fechado, longe demais), eventos (avulso, série,
 * encerrado), locais e serviços — inclusive 3 itens no mesmo ponto (Q20).
 *
 *   node scripts/seed-mapa-local.mjs
 *
 * Portas padrão do `emulators:local` (Auth 9109, Functions 5011). Para o celular (firewall só libera
 * 3000/5001/9199): PORTA_AUTH=9199 PORTA_API=5001 node scripts/seed-mapa-local.mjs
 *
 * Front: `next-dev-isolado` (localhost:3001). Entre com o e-mail do visitante.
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

const H = 3600_000;
const em = (horas) => new Date(Date.now() + horas * H);
const p = (lat, lng, nome) => ({lat, lng, nome, endereco: `${nome}, SC`});

const FLORIPA = p(-27.5954, -48.548, "Centro de Florianópolis");
const lider = await conta("mapa-lider@demo.local");
const visitante = await conta("mapa-visitante@demo.local");
for (const [u, nome] of [[lider, "Lider Mapa"], [visitante, "Visitante Mapa"]]) {
  await api(u, "POST", "/perfil", {nome, moto: "Honda CB 500X", tipoMoto: "trail", pilotagem: "moderada"});
}

const role = async (titulo, extra) => {
  const r = await api(lider, "POST", "/roles", {
    titulo, descricao: "Seed do mapa", ritmo: "moderada", paradas: [],
    localSaida: p(-27.6, -48.55, "Posto Ilha"), destinoFinal: p(-28.07, -48.9, "Serra do Rio do Rastro"),
    ...extra,
  });
  if (r.status >= 300) throw new Error(`role ${titulo}: ${r.status} ${JSON.stringify(r.json)}`);
  return r.json.id ?? r.json.role?.id;
};
const ids = {};
ids.aberto = await role("Rolê aberto sábado", {dataHoraSaida: em(30).toISOString(), acesso: "aberto",
  paradas: [p(-27.85, -48.65, "Café da Serra")]});
ids.aoVivo = await role("Rolê AO VIVO agora", {dataHoraSaida: em(0.2).toISOString(), acesso: "aberto",
  localSaida: p(-27.45, -48.45, "Praça de Canasvieiras")});
ids.fechado = await role("Rolê fechado (sigilo)", {dataHoraSaida: em(50).toISOString(), acesso: "fechado",
  localSaida: p(-27.72, -48.52, "Garagem secreta"), paradas: [p(-27.95, -48.7, "Parada visível")]});
ids.longe = await role("Rolê longe (+10 dias)", {dataHoraSaida: em(24 * 12).toISOString(), acesso: "aberto"});
ids.sp = await role("Rolê em Porto Alegre (fora dos 100 km)", {dataHoraSaida: em(30).toISOString(), acesso: "aberto",
  localSaida: p(-30.03, -51.23, "Centro de Porto Alegre")});

const evento = (id, dados) => gravar(`eventos/${id}`, {
  tipo: "moto_point_semanal", localId: null, acesso: "gratis", linkIngresso: null, atracoes: [],
  fotoCapaUrl: "", informacoes: "", criadorId: lider.uid, motoclubeId: null, participacao: "aberto",
  serieId: null, ocorrenciaYmd: null, ocorrenciaAjustada: false, cancelada: false, fotografoId: null,
  albuns: [], albumNotificado: false, notaMedia: 0, totalAvaliacoes: 0, recomendacoesComboio: 0,
  createdAt: new Date(), updatedAt: new Date(), ...dados,
});
await evento("mapa-evento-avulso", {titulo: "Encontro Moto Point Ilha", local: p(-27.58, -48.5, "Beira-mar Norte"),
  dataHoraAbertura: em(60), dataHoraEncerramento: em(64)});
await evento("mapa-evento-agora", {titulo: "Moto Night (acontecendo)", local: p(-27.62, -48.6, "Lagoa"),
  dataHoraAbertura: em(-1), dataHoraEncerramento: em(3)});
await evento("mapa-evento-encerrado", {titulo: "Evento que já acabou", local: p(-27.6, -48.5, "Passado"),
  dataHoraAbertura: em(-8), dataHoraEncerramento: em(-4)});
await evento("mapa-evento-restrito", {titulo: "Evento restrito (sigilo)", local: p(-27.65, -48.45, "Segredo"),
  dataHoraAbertura: em(40), dataHoraEncerramento: em(44), participacao: "fechado"});
for (const [i, h] of [[1, 100], [2, 268]]) {
  await evento(`mapa-serie-${i}`, {titulo: "Moto Point de quinta", local: p(-27.59, -48.52, "Mercado Público"),
    dataHoraAbertura: em(h), dataHoraEncerramento: em(h + 3), serieId: "mapa-serie", ocorrenciaYmd: null});
}

const local = (id, dados) => gravar(`locais/${id}`, {
  endereco: "Rua Teste, SC", facilidades: [], aberto24h: false, horarios: [], linkMaps: "", fotoFachadaUrl: "",
  fotosUrls: [], fotoAtribuicao: "", googlePlaceId: null, criadorId: lider.uid, notaMedia: 4.5,
  totalAvaliacoes: 8, recomendacoesComboio: 0, createdAt: new Date(), updatedAt: new Date(), ...dados,
});
await local("mapa-local-posto", {nome: "Posto Pit Stop Ilha", tipo: "local", categoria: "posto", lat: -27.61, lng: -48.57, aberto24h: true});
await local("mapa-local-mirante", {nome: "Mirante do Morro", tipo: "local", categoria: "mirante", lat: -27.55, lng: -48.46});
await local("mapa-serv-oficina", {nome: "Oficina do Zé", tipo: "servico", categoria: "oficina_mecanica", lat: -27.63, lng: -48.53});
await local("mapa-serv-guincho", {nome: "Guincho 24h", tipo: "servico", categoria: "guincho_socorro", lat: -27.57, lng: -48.59, aberto24h: true});
for (const n of [1, 2, 3]) {
  await local(`mapa-mesmo-${n}`, {nome: `Mesmo ponto ${n}`, tipo: n === 3 ? "servico" : "local",
    categoria: n === 3 ? "pneus" : "posto", lat: -27.7, lng: -48.4});
}
console.log(JSON.stringify({ids, visitante: "mapa-visitante@demo.local", lider: "mapa-lider@demo.local", senha: SENHA}, null, 2));
