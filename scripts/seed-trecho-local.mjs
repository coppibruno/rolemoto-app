#!/usr/bin/env node
/**
 * Seed da SPEC 077 (trecho A→B por tempo) — SÓ para os emuladores isolados
 * (`npm run emulators:local`, projeto demo-rolemoto). Nunca toca produção.
 *
 * Cria:
 * - 4 contas de teste no Auth emulado (senha em SENHA_TESTE abaixo);
 * - `admin@teste.local` com `admin: true`;
 * - `voce@teste.local`, que segue `rapido@teste.local` e `calmo@teste.local`;
 * - o trecho "Subida do Rio do Rastro" (A na base, B no mirante);
 * - passeios simulados no trecho: rapido 3:58, voce 4:32 (e um mais lento), calmo 6:10.
 *
 * Uso:  node scripts/seed-trecho-local.mjs
 * Front: preview "next-dev-isolado" (http://localhost:3001), entrar com voce@teste.local.
 */

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9109";
const FIRESTORE = "http://127.0.0.1:8181";
const API = `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;
const SENHA_TESTE = "teste-local-077";

const USUARIOS = [
  { chave: "admin", email: "admin@teste.local", nome: "Admin Teste", apelido: "admin_teste" },
  { chave: "voce", email: "voce@teste.local", nome: "Você Teste", apelido: "voce_teste" },
  { chave: "rapido", email: "rapido@teste.local", nome: "Rápido Teste", apelido: "rapido_teste" },
  { chave: "calmo", email: "calmo@teste.local", nome: "Calmo Teste", apelido: "calmo_teste" },
];

/** Base da serra (A) e mirante (B). ~3,6 km em linha reta. */
const A = { lat: -28.4300, lng: -49.5350 };
const B = { lat: -28.3990, lng: -49.5478 };
const RAIO = 300;

const json = async (res) => {
  const texto = await res.text();
  try {
    return texto ? JSON.parse(texto) : {};
  } catch {
    return { texto };
  }
};

const entrar = async ({ email }) => {
  const corpo = JSON.stringify({ email, password: SENHA_TESTE, returnSecureToken: true });
  const headers = { "Content-Type": "application/json" };
  let res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {
    method: "POST", headers, body: corpo,
  });
  if (!res.ok) {
    res = await fetch(
      `${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`,
      { method: "POST", headers, body: corpo },
    );
  }
  const dados = await json(res);
  if (!dados.idToken) throw new Error(`Falha no login de ${email}: ${JSON.stringify(dados)}`);
  return { uid: dados.localId, token: dados.idToken };
};

const api = async (token, metodo, caminho, body) => {
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: await json(res) };
};

const marcarAdmin = async (uid) => {
  const url = `${FIRESTORE}/v1/projects/${PROJETO}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=admin`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: "Bearer owner" },
    body: JSON.stringify({ fields: { admin: { booleanValue: true } } }),
  });
  if (!res.ok) throw new Error(`Falha ao marcar admin: ${res.status}`);
};

/** Polyline do Google, precisão 5 — o mesmo formato do traçado do app. */
const codificarPolyline = (pontos) => {
  let ultimoLat = 0;
  let ultimoLng = 0;
  let saida = "";
  const valor = (v) => {
    let n = v < 0 ? ~(v << 1) : v << 1;
    let s = "";
    while (n >= 0x20) {
      s += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
      n >>= 5;
    }
    return s + String.fromCharCode(n + 63);
  };
  for (const p of pontos) {
    const lat = Math.round(p.lat * 1e5);
    const lng = Math.round(p.lng * 1e5);
    saida += valor(lat - ultimoLat) + valor(lng - ultimoLng);
    ultimoLat = lat;
    ultimoLng = lng;
  }
  return saida;
};

const interpolar = (de, ate, f) => ({
  lat: de.lat + (ate.lat - de.lat) * f,
  lng: de.lng + (ate.lng - de.lng) * f,
});

/** Deslocamento em metros a partir de um ponto, na direção A→B. */
const METROS_POR_GRAU = (6371 * 1000 * Math.PI) / 180;
const DIST_AB_M = Math.hypot(
  (B.lat - A.lat) * METROS_POR_GRAU,
  (B.lng - A.lng) * METROS_POR_GRAU * Math.cos((A.lat * Math.PI) / 180),
);
const andarDe = (centro, metros) => interpolar(centro, { lat: centro.lat + (B.lat - A.lat), lng: centro.lng + (B.lng - A.lng) }, metros / DIST_AB_M);

/** Passeio que sai de A e chega em B em `segundos`, começando `minutosAtras` minutos atrás. */
const passeio = (conquistaId, segundos, minutosAtras) => {
  const inicio = Date.now() - minutosAtras * 60_000;
  const saidaA = inicio + 60_000;
  const entradaB = saidaA + segundos * 1000;
  const fim = entradaB + 120_000;
  const ponto = (p, t) => ({ ...p, t, speed: 12, accuracy: 6, provider: "gps" });
  const pontosA = [-200, -100, 0, 100, 250].map((m, i) => ponto(andarDe(A, m), saidaA - (4 - i) * 2000));
  const pontosB = [-250, -100, 0, 100].map((m, i) => ponto(andarDe(B, m), entradaB + i * 2000));
  const tracado = codificarPolyline([andarDe(A, -800), interpolar(A, B, 0.5), andarDe(B, 600)]);
  const km = Math.round((DIST_AB_M / 1000 + 1.4) * 10) / 10;
  return {
    titulo: "Subida da serra",
    velocidadeMaxKmh: 78,
    velocidadeMediaKmh: 45,
    distanciaKm: km,
    tempoSegundos: Math.round((fim - inicio) / 1000),
    tempoMovimentoSegundos: Math.round((fim - inicio) / 1000) - 30,
    iniciadoEm: new Date(inicio).toISOString(),
    encerradoEm: new Date(fim).toISOString(),
    pontoInicio: { ...andarDe(A, -800), nome: "Lauro Müller", endereco: "" },
    pontoFim: { ...andarDe(B, 600), nome: "Mirante da Serra", endereco: "" },
    tracado,
    tracadoVelocidades: "",
    publica: true,
    amostrasTrecho: [{ conquistaId, pontosA, pontosB }],
  };
};

const principal = async () => {
  const contas = {};
  for (const u of USUARIOS) {
    const conta = await entrar(u);
    const criado = await api(conta.token, "POST", "/perfil", {
      nome: u.nome,
      apelido: u.apelido,
      moto: "XRE 300",
      tipoMoto: null,
      pilotagem: "moderada",
      garupaFrequente: false,
      tipoConta: "piloto",
    });
    if (![201, 409].includes(criado.status)) {
      throw new Error(`Perfil de ${u.email}: ${criado.status} ${JSON.stringify(criado.json)}`);
    }
    contas[u.chave] = conta;
  }
  await marcarAdmin(contas.admin.uid);

  for (const alvo of ["rapido", "calmo"]) {
    await api(contas.voce.token, "POST", `/usuarios/${contas[alvo].uid}/seguir`);
  }

  const admin = await api(contas.admin.token, "GET", "/conquistas/admin");
  let trecho = (admin.json.itens ?? []).find((c) => c.nome === "Subida do Rio do Rastro");
  if (!trecho) {
    const criado = await api(contas.admin.token, "POST", "/conquistas", {
      nome: "Subida do Rio do Rastro",
      tipo: "trecho",
      lat: A.lat,
      lng: A.lng,
      latFim: B.lat,
      lngFim: B.lng,
      raioMetros: RAIO,
    });
    if (criado.status !== 201) throw new Error(`Trecho: ${criado.status} ${JSON.stringify(criado.json)}`);
    trecho = criado.json;
  }

  const corridas = [
    ["rapido", 238, 300],
    ["voce", 302, 240],
    ["voce", 272, 120],
    ["calmo", 370, 60],
  ];
  for (const [quem, segundos, minutosAtras] of corridas) {
    const res = await api(contas[quem].token, "POST", "/telemetria", passeio(trecho.id, segundos, minutosAtras));
    const c = (res.json.conquistas ?? []).map((x) => `${x.novidade} ${x.tempoSegundos}s`).join(", ");
    console.log(`${quem}: ${res.status} ${c || "(passagem sem recorde)"}`);
  }

  const placar = await api(contas.voce.token, "GET", `/conquistas/${trecho.id}/ranking`);
  console.log("Placar visto por voce@teste.local:");
  for (const l of placar.json.itens ?? []) {
    console.log(`  ${l.posicao ?? "-"}. ${l.apelido} ${l.tempoSegundos ?? "-"}s média ${l.velocidadeMediaKmh ?? "-"}`);
  }
  console.log(`Trecho: ${trecho.id}. Front em http://localhost:3001 (entrar com voce@teste.local ou admin@teste.local).`);
};

principal().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
