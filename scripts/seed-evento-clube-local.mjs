#!/usr/bin/env node
/**
 * Seed + checagens de "líder cria evento do clube" — SÓ para os emuladores
 * isolados (`npm run emulators:local`, projeto demo-rolemoto). Nunca toca produção.
 *
 * Cria: admin, Lucas (líder do Redline Teste), Ana (membro), Carla (piloto de
 * fora) e o clube; confere pela API quem cria, quem apaga e quem é avisado.
 * Grava `evidencias-evento-clube/api-checagens.md`.
 *
 *   node scripts/seed-evento-clube-local.mjs
 *
 * Front: preview "next-dev-evidencias" (localhost:3003), senha em SENHA_TESTE.
 */
import {mkdir, readFile, writeFile} from "node:fs/promises";

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9109";
const FIRESTORE = "http://127.0.0.1:8181";
const STORAGE = "http://127.0.0.1:9209";
const BUCKET = "rolemoto-bc47f.firebasestorage.app";
const API = `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;
const SENHA_TESTE = "teste-local-clube";
const PASTA = "evidencias-evento-clube";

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

const subir = async (caminho) => {
  const bytes = await readFile("public/logo-rolemoto.jpeg");
  const res = await fetch(`${STORAGE}/v0/b/${BUCKET}/o?name=${encodeURIComponent(caminho)}`, {
    method: "POST", headers: {"Content-Type": "image/jpeg", Authorization: "Bearer owner"}, body: bytes,
  });
  if (!res.ok) throw new Error(`Upload ${caminho}: ${res.status}`);
  const {downloadTokens} = await json(res);
  const token = downloadTokens ? `&token=${String(downloadTokens).split(",")[0]}` : "";
  return `${STORAGE}/v0/b/${BUCKET}/o/${encodeURIComponent(caminho)}?alt=media${token}`;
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
  const sufixo = Date.now().toString(36).slice(-4);
  const pessoas = {
    admin: ["admin@clube.local", "Admin Teste", "admin_clube"],
    lucas: ["lucas@clube.local", "Lucas Líder", "lucas_lider"],
    ana: ["ana@clube.local", "Ana Membro", "ana_membro"],
    carla: ["carla@clube.local", "Carla De Fora", "carla_fora"],
  };
  const c = {};
  for (const [chave, [email, nome, apelido]] of Object.entries(pessoas)) {
    c[chave] = {...(await entrar(email)), nome};
    await api(c[chave].token, "POST", "/perfil", {
      nome, apelido, moto: "Z900", tipoMoto: null, pilotagem: "moderada",
      garupaFrequente: false, tipoConta: "piloto",
    });
  }
  await fetch(`${FIRESTORE}/v1/projects/${PROJETO}/databases/(default)/documents/users/${c.admin.uid}?updateMask.fieldPaths=admin`, {
    method: "PATCH", headers: {"Content-Type": "application/json", Authorization: "Bearer owner"},
    body: JSON.stringify({fields: {admin: {booleanValue: true}}}),
  });

  const antigos = (await api(c.admin.token, "GET", "/admin/motoclubes?status=ativo")).json.itens ?? [];
  for (const antigo of antigos) await api(c.admin.token, "POST", `/admin/motoclubes/${antigo.id}/arquivar`);
  const brasao = await subir(`motoclubes/${c.admin.uid}/brasao-${sufixo}.jpg`);
  const clube = (await checar("C1", "Admin cadastra o clube Redline Teste com Lucas de líder", 201, c.admin.token,
    "POST", "/admin/motoclubes", {
      nome: "Redline Teste", sigla: "RLT", brasaoUrl: brasao, cidade: "Blumenau", uf: "SC",
      sedeLat: -26.9194, sedeLng: -49.0661, liderId: c.lucas.uid,
    })).json;
  await api(c.lucas.token, "POST", `/motoclubes/${clube.slug}/convites`, {usuarioId: c.ana.uid});
  const conv = ((await api(c.ana.token, "GET", "/motoclube/convites")).json.itens ?? [])[0];
  await checar("C2", "Ana aceita o convite e vira membro", 200, c.ana.token, "PATCH",
    `/motoclube/convites/${conv?.id ?? "x"}`, {acao: "aceitar"});

  const capa = await subir(`eventos/capas/${c.lucas.uid}/encerramento-${sufixo}.jpg`);
  const base = {
    tipo: "moto_point", atracoes: ["musica_ao_vivo"], fotoCapaUrl: capa, informacoes: "",
    local: {lat: -26.9194, lng: -49.0661, endereco: "Vila Germânica, Blumenau - SC", nome: "Vila Germânica"},
    acesso: "gratis", linkIngresso: null,
    dataHoraAbertura: daquiDias(5, 10), dataHoraEncerramento: daquiDias(5, 18),
  };

  const ev = (await checar("E1", "Lucas (líder) cria evento sem mandar o clube → sai como evento do clube", 201,
    c.lucas.token, "POST", "/eventos", {...base, titulo: "Encerramento Redline Teste"})).json;
  anotar("E2", "O evento criado pelo líder fica com o clube dele", ev.motoclubeId === clube.id,
    `motoclubeId=${ev.motoclubeId}`);
  await checar("E3", "Lucas tenta criar evento por outro clube (403)", 403, c.lucas.token, "POST", "/eventos",
    {...base, titulo: "Evento de outro clube", motoclubeId: "clube-que-nao-e-dele"});
  await checar("E4", "Ana (membro comum) tenta criar evento (403)", 403, c.ana.token, "POST", "/eventos",
    {...base, titulo: "Evento da Ana"});
  await checar("E5", "Carla (sem clube) tenta criar evento (403)", 403, c.carla.token, "POST", "/eventos",
    {...base, titulo: "Evento da Carla"});
  const evAdmin = (await checar("E6", "Admin cria evento sem clube (como hoje)", 201, c.admin.token, "POST",
    "/eventos", {...base, titulo: "Moto Point aberto do app"})).json;
  anotar("E7", "Evento do admin sem clube fica com motoclubeId null", evAdmin.motoclubeId === null,
    `motoclubeId=${evAdmin.motoclubeId}`);
  const evAdminClube = (await checar("E8", "Admin cria evento escolhendo o clube", 201, c.admin.token, "POST",
    "/eventos", {...base, titulo: "Track day do RLT", motoclubeId: clube.id})).json;

  const det = (await api(c.lucas.token, "GET", `/eventos/${ev.id}`)).json;
  anotar("D1", "Detalhe para o Lucas: possoGerenciar = true e 'Organizado por Redline Teste'",
    det.possoGerenciar === true && det.motoclube?.nome === "Redline Teste", JSON.stringify({p: det.possoGerenciar, m: det.motoclube}));
  const detAna = (await api(c.ana.token, "GET", `/eventos/${ev.id}`)).json;
  anotar("D2", "Detalhe para a Ana (membro): possoGerenciar = false", detAna.possoGerenciar === false,
    `possoGerenciar=${detAna.possoGerenciar}`);
  const detLucasAdmin = (await api(c.lucas.token, "GET", `/eventos/${evAdmin.id}`)).json;
  anotar("D3", "Lucas não gerencia o evento sem clube do admin", detLucasAdmin.possoGerenciar === false,
    `possoGerenciar=${detLucasAdmin.possoGerenciar}`);

  await checar("G1", "Ana (membro) tenta apagar o evento do clube (403)", 403, c.ana.token, "DELETE",
    `/eventos/${ev.id}`);
  await checar("G2", "Lucas tenta apagar o evento do admin sem clube (403)", 403, c.lucas.token, "DELETE",
    `/eventos/${evAdmin.id}`);
  await checar("G3", "Lucas apaga o evento do clube criado pelo admin (204)", 204, c.lucas.token, "DELETE",
    `/eventos/${evAdminClube.id}`);

  const serie = (await checar("S1", "Lucas cria um encontro semanal do clube", 201, c.lucas.token, "POST",
    "/series-evento", {...base, titulo: "Quarta do RLT", diaSemana: 3, horaAbertura: "19:00",
      horaEncerramento: "22:00", aPartirDe: null})).json;
  anotar("S2", "O encontro semanal do líder fica com o clube dele", serie.serie?.motoclubeId === clube.id,
    `motoclubeId=${serie.serie?.motoclubeId}`);
  const lista = (await checar("S3", "Lucas lista os encontros (só os do clube)", 200, c.lucas.token, "GET",
    "/series-evento")).json;
  anotar("S4", "A lista do Lucas tem só o encontro do RLT", Array.isArray(lista) &&
    lista.length >= 1 && lista.every((s) => s.titulo === "Quarta do RLT"), JSON.stringify(lista?.map?.((s) => s.titulo)));
  await checar("S5", "Ana (membro) tenta listar encontros (403)", 403, c.ana.token, "GET", "/series-evento");
  await checar("S6", "Lucas pausa o encontro do clube", 200, c.lucas.token, "POST",
    `/series-evento/${serie.serie?.id ?? "x"}/pausar`);
  await checar("S7", "Ana tenta pausar o encontro do clube (403)", 403, c.ana.token, "POST",
    `/series-evento/${serie.serie?.id ?? "x"}/retomar`);

  await new Promise((r) => setTimeout(r, 1500));
  const inboxAna = (await api(c.ana.token, "GET", "/notificacoes")).json.itens ?? [];
  const avisos = inboxAna.filter((n) => n.tipo === "evento_motoclube");
  anotar("N1", "Ana (membro) recebeu 'Novo evento do RLT' do encerramento",
    avisos.some((n) => n.title === "Novo evento do RLT" && n.body === "Encerramento Redline Teste"),
    JSON.stringify(avisos.map((n) => `${n.title}: ${n.body}`)));
  const inboxCarla = (await api(c.carla.token, "GET", "/notificacoes")).json.itens ?? [];
  anotar("N2", "Carla (de fora) não recebeu aviso de evento do clube",
    !inboxCarla.some((n) => n.tipo === "evento_motoclube"), `${inboxCarla.length} avisos`);
  const inboxLucas = (await api(c.lucas.token, "GET", "/notificacoes")).json.itens ?? [];
  anotar("N3", "Lucas (quem criou) não recebe o próprio aviso",
    !inboxLucas.some((n) => n.tipo === "evento_motoclube" && n.body === "Encerramento Redline Teste"),
    `${inboxLucas.length} avisos`);

  await mkdir(PASTA, {recursive: true});
  const ok = checagens.filter((x) => x.ok).length;
  await writeFile(`${PASTA}/api-checagens.md`, [
    "# Líder cria evento do clube — checagens de API (emulador isolado)",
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
  console.log("Evento do clube:", ev.id, "· clube:", clube.slug);
};

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
