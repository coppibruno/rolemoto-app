#!/usr/bin/env node
/**
 * Seed + checagens do sigilo da saída no rolê fechado — SÓ para os emuladores
 * isolados (`firebase.integracao.json`, projeto demo-rolemoto). Nunca toca produção.
 *
 * Cria um líder e três pilotos (aceito, pendente e um curioso sem pedido), um
 * rolê FECHADO amanhã às 20:00 com uma parada, e um rolê ABERTO de controle.
 * Confere o que cada um recebe da API e grava a tabela em
 * `evidencias-role-fechado/api-checagens.md`.
 *
 *   node scripts/seed-role-fechado-local.mjs
 *
 * Front: `next-dev-motoclube` (localhost:3002); entrar com os e-mails impressos
 * no fim, senha em SENHA_TESTE.
 */
import {writeFile, mkdir} from "node:fs/promises";

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9109";
const API = `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;
const SENHA_TESTE = "teste-local-fechado";
const PASTA = "evidencias-role-fechado";
const TZ = "America/Sao_Paulo";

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
  const headers = {"Content-Type": "application/json"};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {status: res.status, json: await json(res)};
};

const checagens = [];
const checar = async (id, descricao, esperado, token, metodo, caminho, body) => {
  const r = await api(token, metodo, caminho, body);
  const ok = r.status === esperado;
  checagens.push({id, descricao, esperado, obtido: r.status, ok, detalhe: r.json?.erro ?? ""});
  console.log(`${ok ? "✅" : "❌"} [${id}] ${descricao} → ${r.status}${r.json?.erro ? ` (${r.json.erro})` : ""}`);
  return r;
};
const conferir = (id, descricao, condicao, detalhe = "") => {
  checagens.push({id, descricao, esperado: "verdadeiro", obtido: String(Boolean(condicao)), ok: Boolean(condicao), detalhe});
  console.log(`${condicao ? "✅" : "❌"} [${id}] ${descricao}${detalhe ? ` — ${detalhe}` : ""}`);
};

const horaSP = (iso) => new Intl.DateTimeFormat("pt-BR", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
}).format(new Date(iso));
const diaSP = (iso) => new Intl.DateTimeFormat("en-CA", {timeZone: TZ}).format(new Date(iso));

const ponto = (lat, lng, nome, endereco) => ({lat, lng, nome, endereco});
const SAIDA = ponto(-25.4284, -49.2733, "Posto Graal Barigui", "Rod. BR-277, km 1 — Curitiba");
const PARADA = ponto(-25.4950, -49.0450, "Café Colonial Rio Pequeno", "São José dos Pinhais, PR");
const DESTINO = ponto(-25.4744, -48.8341, "Morretes", "Centro histórico, Morretes, PR");

const resumo = (r) => ({
  saidaOculta: r.saidaOculta ?? false,
  dataHoraSaida: r.dataHoraSaida,
  horaSP: horaSP(r.dataHoraSaida),
  localSaida: r.localSaida ?? {
    nome: r.localSaidaNome, endereco: r.localSaidaEndereco, lat: r.localSaidaLat, lng: r.localSaidaLng,
  },
});

const principal = async () => {
  const sufixo = Date.now().toString(36).slice(-4);
  const pessoas = {
    lider: {nome: "Lucas Líder", moto: "BMW R 1250 GS"},
    aceito: {nome: "Ana Aceita", moto: "Tracer 900"},
    pendente: {nome: "Bruno Pendente", moto: "XRE 300"},
    curioso: {nome: "Carla Curiosa", moto: "CB 500X"},
  };
  const c = {};
  for (const [chave, p] of Object.entries(pessoas)) {
    const email = `${chave}.${sufixo}@teste.local`;
    const conta = await entrar(email);
    const r = await api(conta.token, "POST", "/perfil", {
      nome: p.nome,
      apelido: `${chave}_${sufixo}`,
      moto: p.moto,
      tipoMoto: null,
      pilotagem: "moderada",
      fotoUrl: "",
      garupaFrequente: false,
      tipoConta: "piloto",
    });
    if (![201, 409].includes(r.status)) throw new Error(`Perfil ${email}: ${r.status} ${JSON.stringify(r.json)}`);
    c[chave] = {...conta, email};
  }

  // Amanhã às 20:00 em São Paulo.
  const amanha = diaSP(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString());
  const saida = new Date(`${amanha}T20:00:00-03:00`).toISOString();

  const fechado = await checar("C1", "Líder cria rolê FECHADO amanhã 20:00", 201,
    c.lider.token, "POST", "/roles", {
      titulo: "Serra da Graciosa — rolê fechado",
      descricao: "Grupo pequeno, ritmo de passeio. O líder aprova cada piloto.",
      fotoCapaUrl: "",
      ritmo: "moderada",
      dataHoraSaida: saida,
      localSaida: SAIDA,
      paradas: [PARADA],
      destinoFinal: DESTINO,
      acesso: "fechado",
    });
  const roleId = fechado.json.id;
  if (!roleId) throw new Error("Rolê fechado não criado");

  const aberto = await checar("C2", "Líder cria rolê ABERTO de controle (mesma rota)", 201,
    c.lider.token, "POST", "/roles", {
      titulo: "Serra da Graciosa — rolê aberto",
      descricao: "Controle: rolê aberto mostra tudo.",
      fotoCapaUrl: "",
      ritmo: "moderada",
      dataHoraSaida: saida,
      localSaida: SAIDA,
      paradas: [PARADA],
      destinoFinal: DESTINO,
      acesso: "aberto",
    });
  const abertoId = aberto.json.id;

  await checar("C3", "Ana pede vaga no fechado", 201, c.aceito.token, "POST", `/roles/${roleId}/participacao`);
  await checar("C4", "Líder aceita a Ana", 200, c.lider.token, "PATCH",
    `/aprovacoes/${c.aceito.uid}_${roleId}`, {decisao: "aceitar"});
  await checar("C5", "Bruno pede vaga no fechado (fica pendente)", 201, c.pendente.token, "POST",
    `/roles/${roleId}/participacao`);

  const respostas = {};
  const semSaida = (r) =>
    r.saidaOculta === true &&
    horaSP(r.dataHoraSaida) !== "20:00" &&
    !JSON.stringify(r).includes(SAIDA.nome) &&
    !JSON.stringify(r).includes(String(SAIDA.lat));
  const comSaida = (r) =>
    !r.saidaOculta && horaSP(r.dataHoraSaida) === "20:00" && JSON.stringify(r).includes(SAIDA.nome);

  // Detalhe por papel.
  for (const [id, chave, rotulo, espera] of [
    ["D1", "curioso", "Carla (sem pedido)", "oculta"],
    ["D2", "pendente", "Bruno (pendente)", "oculta"],
    ["D3", "aceito", "Ana (aceita)", "visivel"],
    ["D4", "lider", "Líder", "visivel"],
  ]) {
    const r = await checar(id, `GET /roles/:id como ${rotulo}`, 200, c[chave].token, "GET", `/roles/${roleId}`);
    respostas[`detalhe_${chave}`] = resumo(r.json);
    const ok = espera === "oculta" ? semSaida(r.json) : comSaida(r.json);
    conferir(`${id}a`, espera === "oculta" ?
      `${rotulo}: só o dia, sem hora 20:00 nem "${SAIDA.nome}"` :
      `${rotulo}: hora 20:00 e "${SAIDA.nome}"`,
    ok, `hora=${horaSP(r.json.dataHoraSaida)} · saída="${r.json.localSaida?.nome || r.json.localSaida?.endereco}"`);
    conferir(`${id}b`, `${rotulo}: dia da saída mantido (${amanha})`, diaSP(r.json.dataHoraSaida) === amanha);
  }

  // Feed da Carla.
  const feed = await checar("F1", "Feed (GET /roles) da Carla", 200, c.curioso.token, "GET",
    `/roles?lat=${SAIDA.lat}&lng=${SAIDA.lng}`);
  const itemFechado = (feed.json ?? []).find((r) => r.id === roleId);
  const itemAberto = (feed.json ?? []).find((r) => r.id === abertoId);
  respostas.feed_fechado = itemFechado ? resumo(itemFechado) : null;
  respostas.feed_aberto = itemAberto ? resumo(itemAberto) : null;
  conferir("F1a", "Feed: card do fechado sem hora e sem saída", itemFechado && semSaida(itemFechado));
  conferir("F1b", "Feed: card do aberto (controle) com hora e saída", itemAberto && comSaida(itemAberto));

  // "Meus rolês" do Bruno (pendente).
  const meus = await checar("M1", "Meus rolês do Bruno", 200, c.pendente.token, "GET", "/meus-roles");
  const meuItem = (meus.json.itens ?? []).find((i) => i.roleId === roleId);
  respostas.meus_roles_pendente = meuItem ? {
    status: meuItem.status, saidaOculta: meuItem.saidaOculta ?? false,
    horaSP: horaSP(meuItem.dataHoraSaida), localSaidaEndereco: meuItem.localSaidaEndereco,
  } : null;
  conferir("M1a", "Pedido pendente: sem hora e sem saída", meuItem && meuItem.saidaOculta === true &&
    !meuItem.localSaidaEndereco.includes(SAIDA.endereco) && horaSP(meuItem.dataHoraSaida) !== "20:00");

  // Convite público, sem login.
  const pub = await checar("P1", "Convite público /publico/roles/:id (sem login)", 200, null, "GET", `/publico/roles/${roleId}`);
  respostas.publico_fechado = resumo(pub.json);
  conferir("P1a", "Convite do fechado: sem hora, sem nome e sem coordenada da saída",
    pub.json.saidaOculta === true && horaSP(pub.json.dataHoraSaida) !== "20:00" &&
    pub.json.localSaidaNome === "" && pub.json.localSaidaLat !== SAIDA.lat);
  const pubAberto = await checar("P2", "Convite público do aberto (controle)", 200, null, "GET", `/publico/roles/${abertoId}`);
  conferir("P2a", "Convite do aberto mostra hora e saída", !pubAberto.json.saidaOculta &&
    horaSP(pubAberto.json.dataHoraSaida) === "20:00" && pubAberto.json.localSaidaNome === SAIDA.nome);

  await mkdir(PASTA, {recursive: true});
  const linhas = checagens.map((x) =>
    `| ${x.ok ? "✅" : "❌"} | ${x.id} | ${x.descricao} | ${x.esperado} | ${x.obtido} | ${String(x.detalhe).replace(/\|/g, "\\|")} |`);
  await writeFile(`${PASTA}/api-checagens.md`, [
    "# Rolê fechado — o que cada um recebe da API",
    "",
    `Gerado em ${new Date().toISOString()} contra os emuladores isolados.`,
    `Rolê fechado \`${roleId}\`, saída real amanhã (${amanha}) às 20:00 em "${SAIDA.nome}".`,
    "",
    "| | id | checagem | esperado | obtido | detalhe |",
    "|---|---|---|---|---|---|",
    ...linhas,
    "",
    "## Trechos das respostas",
    "",
    "```json",
    JSON.stringify(respostas, null, 2),
    "```",
    "",
  ].join("\n"));
  await writeFile(`${PASTA}/.cenario.json`, JSON.stringify({
    roleId, abertoId, senha: "SENHA_TESTE no script",
    emails: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.email])),
  }, null, 2));
  console.log(`\nRolê fechado: ${roleId}\nRolê aberto: ${abertoId}`);
  for (const [k, v] of Object.entries(c)) console.log(`${k}: ${v.email}`);
};

principal()
  .then(() => {
    const falhas = checagens.filter((x) => !x.ok).length;
    console.log(`\n${checagens.length - falhas}/${checagens.length} checagens ok`);
    process.exit(falhas ? 1 : 0);
  })
  .catch((erro) => {
    console.error(erro);
    process.exit(1);
  });
