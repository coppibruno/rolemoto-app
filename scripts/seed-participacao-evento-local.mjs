#!/usr/bin/env node
/**
 * Seed + checagens de "quem pode participar" do evento (aberto, fechado, só
 * membros, membros + pedidos) — SÓ para os emuladores isolados
 * (`npm run emulators:local`, projeto demo-rolemoto). Nunca toca produção.
 *
 * Depende de `node scripts/seed-evento-clube-local.mjs` (admin, Lucas líder do
 * RLT, Ana membro, Carla de fora). Grava `evidencias-participacao-evento/api-checagens.md`.
 *
 *   node scripts/seed-participacao-evento-local.mjs
 */
import {mkdir, readFile, writeFile} from "node:fs/promises";

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9109";
const STORAGE = "http://127.0.0.1:9209";
const BUCKET = "rolemoto-bc47f.firebasestorage.app";
const API = `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;
const SENHA_TESTE = "teste-local-clube";
const PASTA = "evidencias-participacao-evento";

const json = async (res) => {
  const texto = await res.text();
  try {
    return texto ? JSON.parse(texto) : {};
  } catch {
    return {texto};
  }
};

const entrar = async (email) => {
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({email, password: SENHA_TESTE, returnSecureToken: true}),
  });
  const dados = await json(res);
  if (!dados.idToken) throw new Error(`Rode antes scripts/seed-evento-clube-local.mjs (${email})`);
  return {uid: dados.localId, token: dados.idToken};
};

const api = async (token, metodo, caminho, body) => {
  const headers = {"Content-Type": "application/json"};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${caminho}`, {
    method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {status: res.status, json: await json(res)};
};

const subir = async (caminho) => {
  const bytes = await readFile("public/logo-rolemoto.jpeg");
  const res = await fetch(`${STORAGE}/v0/b/${BUCKET}/o?name=${encodeURIComponent(caminho)}`, {
    method: "POST", headers: {"Content-Type": "image/jpeg", Authorization: "Bearer owner"}, body: bytes,
  });
  const {downloadTokens} = await json(res);
  return `${STORAGE}/v0/b/${BUCKET}/o/${encodeURIComponent(caminho)}?alt=media&token=${String(downloadTokens).split(",")[0]}`;
};

const checagens = [];
const checar = async (id, descricao, esperado, token, metodo, caminho, body) => {
  const r = await api(token, metodo, caminho, body);
  checagens.push({id, descricao, esperado, obtido: r.status, ok: r.status === esperado,
    erro: r.status >= 400 ? r.json.erro : null});
  return r;
};
const anotar = (id, descricao, ok, detalhe) =>
  checagens.push({id, descricao, esperado: "sim", obtido: ok ? "sim" : "não", ok, erro: ok ? null : detalhe});

const daquiDias = (dias, hora) => {
  const d = new Date(Date.now() + dias * 86_400_000);
  d.setUTCHours(hora + 3, 0, 0, 0);
  return d.toISOString();
};

const principal = async () => {
  const c = {
    admin: await entrar("admin@clube.local"),
    lucas: await entrar("lucas@clube.local"),
    ana: await entrar("ana@clube.local"),
    carla: await entrar("carla@clube.local"),
  };
  const capa = await subir(`eventos/capas/${c.lucas.uid}/participacao-${Date.now()}.jpg`);
  const base = {
    tipo: "moto_point", atracoes: ["musica_ao_vivo"], fotoCapaUrl: capa,
    informacoes: "Portão 2 da Vila Germânica, chegar pela Rua Alberto Stein",
    local: {lat: -26.9194, lng: -49.0661, endereco: "Rua Alberto Stein, Blumenau - SC", nome: "Vila Germânica"},
    acesso: "gratis", linkIngresso: null,
    dataHoraAbertura: daquiDias(4, 10), dataHoraEncerramento: daquiDias(4, 18),
  };

  // ---------- Criação ----------
  const soMembros = (await checar("P1", "Lucas cria evento \"Só membros\" do RLT", 201, c.lucas.token, "POST",
    "/eventos", {...base, titulo: "Encerramento RLT (só membros)", participacao: "so_membros"})).json;
  const misto = (await checar("P2", "Lucas cria evento \"Membros + pedidos\"", 201, c.lucas.token, "POST",
    "/eventos", {...base, titulo: "Track day RLT (membros + pedidos)", participacao: "membros_e_pedidos"})).json;
  const fechado = (await checar("P3", "Admin cria evento \"Fechado\" sem clube", 201, c.admin.token, "POST",
    "/eventos", {...base, titulo: "Confraria fechada", participacao: "fechado"})).json;
  await checar("P4", "Lucas tenta \"Fechado\" (evento do clube) → 400", 400, c.lucas.token, "POST", "/eventos",
    {...base, titulo: "Fechado do clube", participacao: "fechado"});
  await checar("P5", "Admin tenta \"Só membros\" sem clube → 400", 400, c.admin.token, "POST", "/eventos",
    {...base, titulo: "Só membros sem clube", participacao: "so_membros"});
  await checar("P6", "\"Só membros\" com ingresso → 400", 400, c.lucas.token, "POST", "/eventos",
    {...base, titulo: "Exclusivo pago", participacao: "so_membros", acesso: "ingresso",
      linkIngresso: "https://example.com/ingresso"});
  const aberto = (await checar("P7", "Controle: Lucas cria evento aberto do clube", 201, c.lucas.token, "POST",
    "/eventos", {...base, titulo: "Moto point aberto do RLT"})).json;

  // ---------- Sigilo ----------
  const vCarla = (await api(c.carla.token, "GET", `/eventos/${soMembros.id}`)).json;
  anotar("V1", "Carla (de fora) no \"Só membros\": sem horário, sem local, sem recados",
    vCarla.horarioOculto === true && vCarla.local?.endereco === "Local liberado para membros" &&
    vCarla.local?.lat === 0 && vCarla.informacoes === "" && vCarla.dataHoraEncerramento === null,
    JSON.stringify({h: vCarla.horarioOculto, l: vCarla.local, i: vCarla.informacoes}));
  anotar("V2", "Carla vê os participantes (lista liberada)", typeof vCarla.participantes === "object",
    "sem bloco de participantes");
  const vAna = (await api(c.ana.token, "GET", `/eventos/${soMembros.id}`)).json;
  anotar("V3", "Ana (membro) vê horário e local sem se inscrever",
    !vAna.horarioOculto && vAna.local?.nome === "Vila Germânica", JSON.stringify(vAna.local));
  const vCarlaAberto = (await api(c.carla.token, "GET", `/eventos/${aberto.id}`)).json;
  anotar("V4", "Controle: evento aberto mostra tudo para a Carla",
    !vCarlaAberto.horarioOculto && vCarlaAberto.local?.nome === "Vila Germânica", JSON.stringify(vCarlaAberto.local));
  const lista = (await api(c.carla.token, "GET", "/eventos")).json;
  const itemSo = lista.find?.((e) => e.id === soMembros.id);
  const itemMisto = lista.find?.((e) => e.id === misto.id);
  anotar("V5", "Explorar da Carla: \"Só membros\" aparece com sigilo e situação \"bloqueado\"",
    itemSo?.horarioOculto === true && itemSo?.situacao === "bloqueado" && itemSo?.motoclubeSigla === "RLT",
    JSON.stringify({h: itemSo?.horarioOculto, s: itemSo?.situacao, m: itemSo?.motoclubeSigla}));
  anotar("V6", "Explorar da Carla: \"Membros + pedidos\" com situação \"pedir\"",
    itemMisto?.situacao === "pedir" && itemMisto?.horarioOculto === true, JSON.stringify({s: itemMisto?.situacao}));
  const pub = (await api(null, "GET", `/publico/eventos/${soMembros.id}`)).json;
  anotar("V7", "Convite público /e (sem login): sem horário nem endereço",
    pub.horarioOculto === true && pub.localEndereco === "Local liberado para membros" && pub.informacoes === "",
    JSON.stringify({h: pub.horarioOculto, e: pub.localEndereco}));

  // ---------- Só membros ----------
  await checar("S1", "Carla tenta entrar no \"Só membros\" → 403", 403, c.carla.token, "POST",
    `/eventos/${soMembros.id}/inscricao`);
  await checar("S2", "Ana (membro) entra direto no \"Só membros\" → 201", 201, c.ana.token, "POST",
    `/eventos/${soMembros.id}/inscricao`);

  // ---------- Membros + pedidos ----------
  await checar("M1", "Ana (membro) entra direto no \"Membros + pedidos\" → 201", 201, c.ana.token, "POST",
    `/eventos/${misto.id}/inscricao`);
  const pedido = await checar("M2", "Carla (de fora) pede para participar → 202 pendente", 202, c.carla.token,
    "POST", `/eventos/${misto.id}/inscricao`);
  anotar("M3", "O pedido da Carla fica pendente", pedido.json.pedido?.status === "pendente", JSON.stringify(pedido.json));
  const detLucas = (await api(c.lucas.token, "GET", `/eventos/${misto.id}`)).json;
  anotar("M4", "Lucas (líder) vê possoAprovar e 1 pedido pendente",
    detLucas.possoAprovar === true && detLucas.pedidosPendentes === 1,
    JSON.stringify({p: detLucas.possoAprovar, n: detLucas.pedidosPendentes}));
  await checar("M5", "Ana (membro) tenta ver os pedidos → 403", 403, c.ana.token, "GET", `/eventos/${misto.id}/pedidos`);
  const fila = (await checar("M6", "Lucas lista os pedidos", 200, c.lucas.token, "GET",
    `/eventos/${misto.id}/pedidos`)).json;
  anotar("M7", "Na fila do Lucas está a Carla", fila.itens?.[0]?.nome === "Carla De Fora", JSON.stringify(fila.itens));
  await checar("M8", "Lucas aceita a Carla", 200, c.lucas.token, "PATCH", `/eventos/${misto.id}/pedidos/${c.carla.uid}`,
    {decisao: "aceitar"});
  const vCarlaAceita = (await api(c.carla.token, "GET", `/eventos/${misto.id}`)).json;
  anotar("M9", "Carla aceita: inscrita e já vê horário e local",
    vCarlaAceita.inscrito === true && !vCarlaAceita.horarioOculto && vCarlaAceita.local?.nome === "Vila Germânica",
    JSON.stringify({i: vCarlaAceita.inscrito, h: vCarlaAceita.horarioOculto}));

  // ---------- Fechado ----------
  await checar("F1", "Ana pede para entrar no evento fechado → 202", 202, c.ana.token, "POST",
    `/eventos/${fechado.id}/inscricao`);
  await checar("F2", "Carla pede para entrar no evento fechado → 202", 202, c.carla.token, "POST",
    `/eventos/${fechado.id}/inscricao`);
  await checar("F3", "Lucas (líder de clube, não criador) tenta ver os pedidos do fechado → 403", 403,
    c.lucas.token, "GET", `/eventos/${fechado.id}/pedidos`);
  await checar("F4", "Admin (criador) recusa a Carla", 200, c.admin.token, "PATCH",
    `/eventos/${fechado.id}/pedidos/${c.carla.uid}`, {decisao: "recusar"});
  await checar("F5", "Carla recusada tenta pedir de novo → 409", 409, c.carla.token, "POST",
    `/eventos/${fechado.id}/inscricao`);
  const vAnaFechado = (await api(c.ana.token, "GET", `/eventos/${fechado.id}`)).json;
  anotar("F6", "Ana com pedido pendente no fechado continua sem horário/local (situação pendente)",
    vAnaFechado.horarioOculto === true && vAnaFechado.situacao === "pendente",
    JSON.stringify({h: vAnaFechado.horarioOculto, s: vAnaFechado.situacao}));

  // ---------- Avisos ----------
  await new Promise((r) => setTimeout(r, 1500));
  const nLucas = (await api(c.lucas.token, "GET", "/notificacoes")).json.itens ?? [];
  anotar("N1", "Lucas recebeu \"Pedido para participar\" do Track day",
    nLucas.some((n) => n.tipo === "pedido_evento" && n.body.startsWith("Track day")), JSON.stringify(nLucas.map((n) => n.tipo)));
  const nCarla = (await api(c.carla.token, "GET", "/notificacoes")).json.itens ?? [];
  anotar("N2", "Carla recebeu \"Pedido aceito\" e \"Pedido recusado\"",
    nCarla.some((n) => n.title.startsWith("Pedido aceito")) && nCarla.some((n) => n.title === "Pedido recusado"),
    JSON.stringify(nCarla.map((n) => n.title)));

  await mkdir(PASTA, {recursive: true});
  const ok = checagens.filter((x) => x.ok).length;
  await writeFile(`${PASTA}/api-checagens.md`, [
    "# Quem pode participar do evento — checagens de API (emulador isolado)",
    "",
    `**${ok}/${checagens.length} ok**`,
    "",
    "| # | Checagem | Esperado | Obtido | |",
    "|---|---|---|---|---|",
    ...checagens.map((x) =>
      `| ${x.id} | ${x.descricao}${x.erro ? ` <br><sub>${String(x.erro).replaceAll("|", "/")}</sub>` : ""} | ${x.esperado} | ${x.obtido} | ${x.ok ? "✅" : "❌"} |`),
    "",
  ].join("\n"));
  console.log(`${ok}/${checagens.length} ok`);
  for (const x of checagens.filter((y) => !y.ok)) console.log("FALHOU", x.id, x.descricao, x.obtido, x.erro);
  console.log(JSON.stringify({soMembros: soMembros.id, misto: misto.id, fechado: fechado.id, aberto: aberto.id}));
};

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
