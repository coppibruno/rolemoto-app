#!/usr/bin/env node
/**
 * SPEC 082 (E2) — grava 3 rolês (um privado) para o usuário de teste do Mapa, só nos emuladores
 * isolados. Depois disso `GET /desbravado` deve devolver as cidades dos traçados.
 *
 *   node scripts/seed-desbravado-local.mjs            # emulators:local padrão (9109/5011)
 *   PORTA_AUTH=9199 PORTA_API=5001 node scripts/seed-desbravado-local.mjs   # portas liberadas p/ o celular
 */
const AUTH = `http://127.0.0.1:${process.env.PORTA_AUTH ?? 9109}`;
const API = `http://127.0.0.1:${process.env.PORTA_API ?? 5011}/demo-rolemoto/us-central1/api`;
const SENHA = "senha-123456";

const codificar = (pontos) => {
  let lat0 = 0, lng0 = 0, out = "";
  const valor = (n) => {
    let v = n < 0 ? ~(n << 1) : n << 1, s = "";
    while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; }
    return s + String.fromCharCode(v + 63);
  };
  for (const p of pontos) {
    const lat = Math.round(p.lat * 1e5), lng = Math.round(p.lng * 1e5);
    out += valor(lat - lat0) + valor(lng - lng0);
    lat0 = lat; lng0 = lng;
  }
  return out;
};
const entre = (a, b, passos) => Array.from({length: passos + 1}, (_, i) => ({
  lat: a.lat + ((b.lat - a.lat) * i) / passos, lng: a.lng + ((b.lng - a.lng) * i) / passos,
}));
const rota = (...pts) => pts.slice(1).flatMap((p, i) => entre(pts[i], p, 40));

const login = async (email) => {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({email, password: SENHA, returnSecureToken: true}),
  });
  return (await r.json()).idToken;
};
const token = await login("mapa-visitante@demo.local");
const ponto = (p, nome) => ({lat: p.lat, lng: p.lng, nome, endereco: `${nome}, SC`});

const F = {lat: -27.595, lng: -48.548}, SJ = {lat: -27.614, lng: -48.637}, PA = {lat: -27.645, lng: -48.668};
const SA = {lat: -27.69, lng: -48.78}, JV = {lat: -26.30, lng: -48.85}, CT = {lat: -25.43, lng: -49.27};
const SL = {lat: -28.48, lng: -49.01};

const gravar = async (titulo, pts, publica, horasAtras) => {
  const fim = Date.now() - horasAtras * 3600_000;
  const r = await fetch(`${API}/telemetria`, {
    method: "POST",
    headers: {"Content-Type": "application/json", Authorization: `Bearer ${token}`},
    body: JSON.stringify({
      titulo, velocidadeMaxKmh: 95, velocidadeMediaKmh: 60, distanciaKm: 40, tempoSegundos: 3600,
      tempoMovimentoSegundos: 3300, iniciadoEm: new Date(fim - 3600_000).toISOString(),
      encerradoEm: new Date(fim).toISOString(), pontoInicio: ponto(pts[0], "Início"),
      pontoFim: ponto(pts[pts.length - 1], "Fim"), tracado: codificar(pts), tracadoVelocidades: "", publica, fotosUrls: [],
    }),
  });
  console.log(titulo, r.status, r.status >= 300 ? await r.text() : "ok");
};
await gravar("Ilha → Palhoça → Santo Amaro (2 cidades novas)", rota(F, SJ, PA, SA), true, 5);
await gravar("Norte: Joinville → Curitiba (privado)", rota(JV, CT), false, 30);
await gravar("Sul de SC", rota(F, SL), true, 50);
const d = await (await fetch(`${API}/desbravado`, {headers: {Authorization: `Bearer ${token}`}})).json();
console.log({cidades: d.municipios?.length, porEstado: d.porEstado, kmTotal: d.kmTotal, tracados: d.tracados?.length});
