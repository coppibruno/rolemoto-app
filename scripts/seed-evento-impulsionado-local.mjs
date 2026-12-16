#!/usr/bin/env node
/**
 * SPEC 089 — seed + checagens do evento impulsionado e do cupom do evento.
 * SÓ para os emuladores isolados (demo-rolemoto). Nunca toca produção.
 *
 *   PORTA_AUTH=9199 PORTA_API=5001 node scripts/seed-evento-impulsionado-local.mjs
 *
 * Contas (senha senha-123456): imp-admin, imp-dono, imp-piloto1..imp-piloto5 @demo.local
 */
const PROJETO = "demo-rolemoto";
const AUTH = `http://127.0.0.1:${process.env.PORTA_AUTH ?? 9199}`;
const FS = "http://127.0.0.1:8181";
const API = `http://127.0.0.1:${process.env.PORTA_API ?? 5001}/${PROJETO}/us-central1/api`;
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
const resultados = [];
const checar = (id, descricao, ok, detalhe = "") => {
  resultados.push({id, ok});
  console.log(`${ok ? "OK  " : "FALHA"} ${id} ${descricao}${ok ? "" : ` -> ${detalhe}`}`);
};

const H = 3600_000;
const em = (h) => new Date(Date.now() + h * H);
const p = (lat, lng, nome) => ({lat, lng, nome, endereco: `${nome}, Florianópolis - SC`});

const NOMES = ["Alex", "Bia", "Caio", "Duda", "Edu"];
const admin = await conta("imp-admin@demo.local");
const dono = await conta("imp-dono@demo.local");
const pilotos = [];
for (let i = 1; i <= 5; i++) pilotos.push(await conta(`imp-piloto${i}@demo.local`));
for (const [u, nome, moto] of [[admin, "Admin Imp", "BMW GS"], [dono, "Dono Lounge", "Harley 883"],
  ...pilotos.map((u, i) => [u, NOMES[i], `Moto ${i + 1}`])]) {
  await api(u, "POST", "/perfil", {nome, moto, tipoMoto: "trail", pilotagem: "moderada"});
}
await gravar(`users/${admin.uid}`, {admin: true});

const LOCAL_ID = "imp-lounge";
await gravar(`locais/${LOCAL_ID}`, {
  nome: "Lounge Teste", tipo: "local", categoria: "bar", lat: -27.59, lng: -48.55,
  endereco: "Av. Beira Mar, Florianópolis - SC", facilidades: [], aberto24h: false, horarios: [],
  linkMaps: "", fotoFachadaUrl: "", fotosUrls: [], fotoAtribuicao: "", googlePlaceId: null,
  criadorId: admin.uid, notaMedia: 0, totalAvaliacoes: 0, recomendacoesComboio: 0,
  createdAt: new Date(), updatedAt: new Date(),
});
let r = await api(admin, "PUT", `/locais/${LOCAL_ID}/dono`, {uid: dono.uid});
checar("D1", "admin vincula o dono ao local", r.status === 200, JSON.stringify(r.json));

r = await api(dono, "POST", `/locais/${LOCAL_ID}/ofertas`, {
  titulo: "Energético grátis", tipo: "brinde", valor: null, codigo: "ENERGIA", regra: "Mostre esta tela no balcão",
  tetoDia: null, dias: [], horaInicio: null, horaFim: null,
});
checar("D2", "dono cria a oferta", r.status === 201, JSON.stringify(r.json));
const ofertaId = r.json.id;

const base = {
  tipo: "moto_point", atracoes: [], fotoCapaUrl: "https://picsum.photos/seed/lounge/800/450",
  informacoes: "Inauguração da lounge", acesso: "gratis", linkIngresso: null,
  local: p(-27.59, -48.55, "Lounge Teste"), localId: LOCAL_ID,
};
// A: hoje à noite, impulsionado, 3 vagas. B: depois de amanhã, cupom sem destaque.
r = await api(admin, "POST", "/eventos", {...base, titulo: "Inauguração Lounge", dataHoraAbertura: em(5).toISOString(),
  dataHoraEncerramento: em(9).toISOString(), cupomEvento: {ofertaId}});
checar("C2", "admin cria o evento com cupom ", r.status === 201, JSON.stringify(r.json));
const eventoA = r.json.id;
r = await api(admin, "POST", "/eventos", {...base, titulo: "Noite da Lounge", dataHoraAbertura: em(53).toISOString(),
  dataHoraEncerramento: em(57).toISOString(), cupomEvento: {ofertaId}});
const eventoB = r.json.id;
r = await api(admin, "POST", "/eventos", {...base, titulo: "Evento sem cupom do evento", localId: LOCAL_ID,
  dataHoraAbertura: em(80).toISOString(), dataHoraEncerramento: em(84).toISOString()});
const eventoC = r.json.id;

r = await api(dono, "PUT", `/eventos/${eventoA}/impulsionamento`, {inicio: new Date().toISOString(), fim: em(9).toISOString()});
checar("I1", "não-admin impulsionar → 403", r.status === 403, String(r.status));
r = await api(admin, "PUT", `/eventos/${eventoA}/impulsionamento`, {inicio: new Date().toISOString(), fim: em(10).toISOString()});
checar("I2", "fim depois do término → 400", r.status === 400, JSON.stringify(r.json));
r = await api(admin, "PUT", `/eventos/${eventoA}/impulsionamento`, {inicio: new Date().toISOString(), fim: em(8.9).toISOString()});
checar("I3", "admin impulsiona → 200", r.status === 200, JSON.stringify(r.json));
r = await api(admin, "PUT", `/eventos/${eventoB}/impulsionamento`, {inicio: new Date().toISOString(), fim: em(56).toISOString()});
checar("I4", "segundo destaque na mesma região → 409", r.status === 409, JSON.stringify(r.json));

const lista = (await api(pilotos[0], "GET", "/eventos?lat=-27.6&lng=-48.55")).json;
checar("L1", "destaque vem primeiro, com cupom e sem repetir",
  lista[0]?.id === eventoA && lista[0]?.destaque === true && lista[0]?.cupom?.titulo === "Energético grátis" && !("vagas" in lista[0].cupom) &&
  lista.filter((e) => e.id === eventoA).length === 1 && !("impulsionamento" in lista[0]) && !("cupomEvento" in lista[0]),
  JSON.stringify(lista[0]));
const itC = lista.find((e) => e.id === eventoC);
checar("L2", "evento sem cupom do evento mostra ofertaLocal", itC?.cupom === null && itC?.ofertaLocal?.titulo === "Energético grátis", JSON.stringify(itC?.ofertaLocal));
const longe = (await api(pilotos[0], "GET", "/eventos?lat=-30.03&lng=-51.23&raioKm=100")).json;
checar("L3", "usuário a >100 km não vê destaque", !longe.some?.((e) => e.destaque), "");
const busca = (await api(pilotos[0], "GET", "/eventos?lat=-27.6&lng=-48.55&q=zzzz")).json;
checar("L4", "busca que o destaque não atende → sem destaque", !busca.some?.((e) => e.destaque), "");

// cupom só informa: sem vaga, sem contagem
const dAntes = (await api(pilotos[0], "GET", `/eventos/${eventoA}`)).json;
checar("V1", "não inscrito vê o cupom, mas sem código e sem contagem",
  dAntes.cupom?.titulo === "Energético grátis" && dAntes.cupom?.codigo === null &&
  !("vagas" in dAntes.cupom) && !("esgotado" in dAntes.cupom), JSON.stringify(dAntes.cupom));
const rs = await Promise.all(pilotos.map((u) => api(u, "POST", `/eventos/${eventoA}/inscricao`)));
checar("V2", "todas as 5 inscrições criadas e sem 'cupom' na resposta",
  rs.every((x) => x.status === 201 && !("cupom" in x.json)), JSON.stringify(rs.map((x) => x.status)));
const dDepois = (await api(pilotos[1], "GET", `/eventos/${eventoA}`)).json;
checar("V3", "inscrito vê o código no dia do evento", dDepois.cupom?.codigo === "ENERGIA", JSON.stringify(dDepois.cupom));
const dB = (await api(pilotos[0], "GET", `/eventos/${eventoB}`)).json;
checar("V4", "evento de outro dia: cupom sem código", dB.cupom?.codigo === null && !!dB.cupom?.titulo, JSON.stringify(dB.cupom));
const bal = (await api(dono, "GET", `/locais/${LOCAL_ID}/balcao`)).json;
checar("V5", "balcão não lista garantidos", !("eventos" in bal), JSON.stringify(Object.keys(bal)));
r = await api(pilotos[0], "PATCH", `/eventos/${eventoA}`, {cupomEvento: {ofertaId}});
checar("E1", "quem não é admin nem dono não configura cupom → 403", r.status === 403, String(r.status));
r = await api(admin, "PATCH", `/eventos/${eventoC}`, {cupomEvento: {ofertaId}});
checar("E2", "admin configura cupom no evento sem cupom → 200", r.status === 200, JSON.stringify(r.json));
r = await api(admin, "PATCH", `/eventos/${eventoC}`, {cupomEvento: null});
checar("E3", "admin remove o cupom → 200", r.status === 200 && !("cupomEvento" in r.json), JSON.stringify(r.json));

console.log(JSON.stringify({eventoA, eventoB, eventoC, ofertaId, senha: SENHA,
  contas: ["imp-admin", "imp-dono", "imp-piloto1", "imp-piloto2", "imp-piloto3", "imp-piloto4", "imp-piloto5"].map((c) => `${c}@demo.local`)}, null, 2));
const falhas = resultados.filter((x) => !x.ok);
console.log(`${resultados.length - falhas.length}/${resultados.length} ok`);
process.exit(falhas.length ? 1 : 0);
