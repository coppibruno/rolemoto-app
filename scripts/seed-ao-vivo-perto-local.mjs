#!/usr/bin/env node
/**
 * Seed + checagens de "entrar no rolê depois que começou" e do banner
 * "ao vivo perto de você" — SÓ para os emuladores isolados
 * (`firebase.integracao.json`, projeto demo-rolemoto). Nunca toca produção.
 *
 * Cria um líder, um visitante e dois rolês já iniciados em Curitiba: um
 * aberto e um fechado. O visitante (em Curitiba) vê só o aberto no banner,
 * não vê nada de Porto Alegre e consegue entrar/pedir vaga com o rolê ao vivo.
 *
 *   node scripts/seed-ao-vivo-perto-local.mjs
 *
 * Front: `next-dev-evidencias` (localhost:3003); entrar com o e-mail do
 * visitante impresso no fim, senha em SENHA_TESTE.
 */
import {mkdir, writeFile} from "node:fs/promises";

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9109";
const API = `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;
const SENHA_TESTE = "teste-local-ao-vivo";
const PASTA = "evidencias-ao-vivo-perto";

const CURITIBA = {lat: -25.43, lng: -49.27};
const PORTO_ALEGRE = {lat: -30.03, lng: -51.23};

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

const checagens = [];
const checar = async (id, descricao, esperado, token, metodo, caminho, body) => {
  const r = await api(token, metodo, caminho, body);
  const ok = r.status === esperado;
  checagens.push({id, descricao, esperado, obtido: r.status, ok, erro: r.json?.erro ?? ""});
  console.log(`${ok ? "✅" : "❌"} [${id}] ${descricao} → ${r.status}${r.json?.erro ? ` (${r.json.erro})` : ""}`);
  return r;
};
const conferir = (id, descricao, condicao, detalhe = "") => {
  checagens.push({id, descricao, esperado: "verdadeiro", obtido: String(condicao), ok: Boolean(condicao), erro: detalhe});
  console.log(`${condicao ? "✅" : "❌"} [${id}] ${descricao}${detalhe ? ` — ${detalhe}` : ""}`);
};

const ponto = (lat, lng, nome) => ({lat, lng, endereco: nome, nome});

const criarRole = async (lider, titulo, acesso) => {
  const r = await checar("C1", `Líder cria rolê ${acesso}`, 201, lider.token, "POST", "/roles", {
    titulo,
    descricao: "Encontro 15 min antes, tanque cheio.",
    fotoCapaUrl: "",
    ritmo: "moderada",
    dataHoraSaida: new Date(Date.now() + 20 * 60_000).toISOString(),
    localSaida: ponto(-25.4284, -49.2733, "Praça do Japão, Curitiba"),
    paradas: [],
    destinoFinal: ponto(-25.4744, -48.8341, "Morretes"),
    acesso,
    localizacaoAoVivo: false,
  });
  if (!r.json.id) throw new Error(`Rolê ${acesso} não criado`);
  await checar("C2", `Líder inicia o rolê ${acesso}`, 200, lider.token, "POST", `/roles/${r.json.id}/iniciar`);
  return r.json.id;
};

const perto = (token, {lat, lng}) =>
  api(token, "GET", `/roles/ao-vivo-perto?lat=${lat}&lng=${lng}`);

const montar = async () => {
  const sufixo = Date.now().toString(36).slice(-4);
  const c = {};
  for (const chave of ["lider", "visitante", "atrasado"]) {
    const email = `${chave}.${sufixo}@teste.local`;
    const conta = await entrar(email);
    const r = await api(conta.token, "POST", "/perfil", {
      nome: `${chave} ${sufixo}`,
      apelido: `${chave}_${sufixo}`,
      moto: "Tracer 900",
      tipoMoto: null,
      pilotagem: "moderada",
      fotoUrl: "",
      garupaFrequente: false,
      tipoConta: "piloto",
    });
    if (![201, 409].includes(r.status)) throw new Error(`Perfil ${email}: ${r.status} ${JSON.stringify(r.json)}`);
    c[chave] = {...conta, email};
  }

  const aberto = await criarRole(c.lider, `Serra ao vivo ${sufixo}`, "aberto");
  const fechado = await criarRole(c.lider, `Rolê fechado ${sufixo}`, "fechado");

  const r1 = await checar("B1", "Visitante em Curitiba pede rolês ao vivo perto", 200,
    c.visitante.token, "GET", `/roles/ao-vivo-perto?lat=${CURITIBA.lat}&lng=${CURITIBA.lng}`);
  const ids = (r1.json.roles ?? []).map((r) => r.id);
  conferir("B1a", "Rolê aberto ao vivo aparece", ids.includes(aberto));
  conferir("B1b", "Rolê fechado não aparece (ponto de encontro em sigilo)", !ids.includes(fechado));

  const r2 = await perto(c.visitante.token, PORTO_ALEGRE);
  conferir("B2", "De Porto Alegre (> 100 km) nada aparece",
    !(r2.json.roles ?? []).some((r) => r.id === aberto || r.id === fechado));

  const r3 = await perto(c.lider.token, CURITIBA);
  conferir("B3", "O líder não vê o próprio rolê no banner",
    !(r3.json.roles ?? []).some((r) => r.id === aberto));

  await checar("B4", "Sem lat/lng é 400", 400, c.visitante.token, "GET", "/roles/ao-vivo-perto");

  const e1 = await checar("E1", "Atrasado entra no rolê aberto já iniciado", 201,
    c.atrasado.token, "POST", `/roles/${aberto}/participacao`);
  conferir("E1a", "Entrada aceita na hora (regra do aberto)", e1.json.aceito === true);
  const e2 = await checar("E2", "Atrasado pede vaga no fechado já iniciado", 201,
    c.atrasado.token, "POST", `/roles/${fechado}/participacao`);
  conferir("E2a", "Pedido fica pendente (regra do fechado)", e2.json.aceito === false);

  const r4 = await perto(c.atrasado.token, CURITIBA);
  conferir("B5", "Depois de entrar, o rolê sai do banner dele",
    !(r4.json.roles ?? []).some((r) => r.id === aberto));

  await mkdir(PASTA, {recursive: true});
  const linhas = checagens.map((x) =>
    `| ${x.ok ? "✅" : "❌"} | ${x.id} | ${x.descricao} | ${x.esperado} | ${x.obtido} | ${x.erro} |`);
  await writeFile(`${PASTA}/api-checagens.md`, [
    "# Entrar no rolê ao vivo + banner ao vivo perto",
    "",
    `Gerado em ${new Date().toISOString()} contra os emuladores isolados.`,
    "",
    "| | id | checagem | esperado | obtido | erro |",
    "|---|---|---|---|---|---|",
    ...linhas,
    "",
  ].join("\n"));
  console.log(`\nAberto: ${aberto}\nFechado: ${fechado}\nVisitante: ${c.visitante.email}`);
};

montar()
  .then(() => {
    const falhas = checagens.filter((x) => !x.ok).length;
    console.log(`\n${checagens.length - falhas}/${checagens.length} checagens ok`);
    process.exit(falhas ? 1 : 0);
  })
  .catch((erro) => {
    console.error(erro);
    process.exit(1);
  });
