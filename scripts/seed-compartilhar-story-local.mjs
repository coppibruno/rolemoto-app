#!/usr/bin/env node
/**
 * Seed + checagens da SPEC 081 (compartilhar no story) — SÓ para os emuladores
 * isolados (`firebase.integracao.json`, projeto demo-rolemoto). Nunca toca produção.
 *
 * Uso: node scripts/seed-compartilhar-story-local.mjs <pasta-com-imagens>
 *   (a pasta precisa de avatar-0.jpg, avatar-1.jpg, foto-1.jpg, foto-2.jpg)
 * Saída: evidencias-compartilhar-story/api-checagens.md e contas.json.
 */
import {readFile, writeFile, mkdir} from "node:fs/promises";
import path from "node:path";

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9119";
const STORAGE = "http://127.0.0.1:9219";
const BUCKET = "rolemoto-bc47f.firebasestorage.app";
const FIRESTORE = "http://127.0.0.1:8191";
const BUCKET_ADMIN = "demo-rolemoto.appspot.com";
const API = `http://127.0.0.1:5021/${PROJETO}/us-central1/api`;
const SENHA_TESTE = "teste-local-story";
const PASTA_IMG = process.argv[2];
const SAIDA = "evidencias-compartilhar-story";
if (!PASTA_IMG) {
  console.error("Uso: node scripts/seed-compartilhar-story-local.mjs <pasta-com-imagens>");
  process.exit(1);
}
const sufixo = Date.now().toString(36).slice(-4);
const checagens = [];

const json = async (res) => {
  const texto = await res.text();
  try { return texto ? JSON.parse(texto) : {}; } catch { return {texto}; }
};
const entrar = async (email) => {
  const corpo = JSON.stringify({email, password: SENHA_TESTE, returnSecureToken: true});
  const headers = {"Content-Type": "application/json"};
  let res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {method: "POST", headers, body: corpo});
  if (!res.ok) {
    res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {method: "POST", headers, body: corpo});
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
const checar = async (id, descricao, esperado, token, metodo, caminho, body) => {
  const r = await api(token, metodo, caminho, body);
  const ok = r.status === esperado;
  checagens.push({id, descricao, esperado, obtido: r.status, ok, erro: r.json?.erro ?? ""});
  console.log(`${ok ? "✅" : "❌"} [${id}] ${descricao} → ${r.status}${r.json?.erro ? ` (${r.json.erro})` : ""}`);
  return r;
};
const conferir = (id, descricao, condicao, detalhe = "") => {
  checagens.push({id, descricao, esperado: "verdadeiro", obtido: String(Boolean(condicao)), ok: Boolean(condicao), erro: detalhe});
  console.log(`${condicao ? "✅" : "❌"} [${id}] ${descricao}${detalhe ? ` — ${detalhe}` : ""}`);
};
const subirImagem = async (caminho, arquivo) => {
  const bytes = await readFile(path.join(PASTA_IMG, arquivo));
  const res = await fetch(`${STORAGE}/v0/b/${BUCKET}/o?name=${encodeURIComponent(caminho)}`, {
    method: "POST", headers: {"Content-Type": "image/jpeg", Authorization: "Bearer owner"}, body: bytes,
  });
  if (!res.ok) throw new Error(`Upload ${caminho}: ${res.status}`);
  const {downloadTokens} = await json(res);
  const token = downloadTokens ? `&token=${String(downloadTokens).split(",")[0]}` : "";
  return `${STORAGE}/v0/b/${BUCKET}/o/${encodeURIComponent(caminho)}?alt=media${token}`;
};
const firestorePatch = async (colecao, id, campos) => {
  const mask = Object.keys(campos).map((c) => `updateMask.fieldPaths=${c}`).join("&");
  const url = `${FIRESTORE}/v1/projects/${PROJETO}/databases/(default)/documents/${colecao}/${id}?${mask}`;
  const res = await fetch(url, {
    method: "PATCH", headers: {"Content-Type": "application/json", Authorization: "Bearer owner"},
    body: JSON.stringify({fields: campos}),
  });
  if (!res.ok) throw new Error(`PATCH ${colecao}/${id}: ${res.status} ${await res.text()}`);
};
/** Quirk do emulador: o Admin SDK lê do bucket padrão; o app grava no do cliente. */
const espelharNoBucketAdmin = async (caminho, arquivo) => {
  const bytes = await readFile(path.join(PASTA_IMG, arquivo));
  await fetch(`${STORAGE}/v0/b/${BUCKET_ADMIN}/o?name=${encodeURIComponent(caminho)}`, {
    method: "POST", headers: {"Content-Type": "image/jpeg", Authorization: "Bearer owner"}, body: bytes,
  });
};
const daquiDias = (dias, hora) => {
  const d = new Date(Date.now() + dias * 86_400_000);
  d.setUTCHours(hora + 3, 0, 0, 0);
  return d.toISOString();
};
const ponto = (lat, lng, nome, endereco) => ({lat, lng, nome, endereco});

const principal = async () => {
  const PESSOAS = {
    ana: ["Ana Autora", "ana_autora", "avatar-0.jpg"],
    beto: ["Beto Compartilha", "beto_story", "avatar-1.jpg"],
    caio: ["Caio Curioso", "caio_curioso", "avatar-0.jpg"],
  };
  const c = {};
  for (const [chave, [nome, apelido, avatar]] of Object.entries(PESSOAS)) {
    const email = `${chave}.${sufixo}@teste.local`;
    const conta = await entrar(email);
    const fotoUrl = await subirImagem(`avatars/${conta.uid}.jpg`, avatar);
    const criado = await api(conta.token, "POST", "/perfil", {
      nome, apelido: `${apelido}_${sufixo}`, moto: "Tracer 900", tipoMoto: null,
      pilotagem: "moderada", fotoUrl, garupaFrequente: false, tipoConta: "piloto",
    });
    if (![201, 409].includes(criado.status)) throw new Error(`Perfil ${email}: ${criado.status} ${JSON.stringify(criado.json)}`);
    c[chave] = {...conta, email, nome, apelido: `${apelido}_${sufixo}`};
  }
  await firestorePatch("users", c.ana.uid, {admin: {booleanValue: true}});
  // Beto segue a Ana (vê os cards dela no Início); Caio segue o Beto (vê o story dele).
  await api(c.beto.token, "POST", `/usuarios/${c.ana.uid}/seguir`);
  await api(c.caio.token, "POST", `/usuarios/${c.beto.uid}/seguir`);
  await api(c.caio.token, "POST", `/usuarios/${c.ana.uid}/seguir`);

  const capa = await subirImagem(`roles/capas/${c.ana.uid}/capa-${sufixo}.jpg`, "foto-1.jpg");
  const capaEvento = await subirImagem(`eventos/capas/${c.ana.uid}/capa-${sufixo}.jpg`, "foto-2.jpg");
  const SAIDA_P = ponto(-25.4284, -49.2733, "Posto Graal Barigui", "Rod. BR-277, km 1 — Curitiba");
  const DESTINO = ponto(-25.4744, -48.8341, "Morretes", "Centro histórico, Morretes, PR");
  const rolePayload = (titulo, acesso) => ({
    titulo, descricao: "Rolê de teste da SPEC 081.", fotoCapaUrl: capa, ritmo: "moderada",
    dataHoraSaida: daquiDias(2, 8), localSaida: SAIDA_P, paradas: [], destinoFinal: DESTINO, acesso,
  });

  // ---------- Conteúdo da Ana ----------
  const role = (await checar("A1", "Ana cria rolê aberto", 201, c.ana.token, "POST", "/roles", rolePayload("Serra da Graciosa", "aberto"))).json;
  const roleFechado = (await checar("A2", "Ana cria rolê fechado", 201, c.ana.token, "POST", "/roles", rolePayload("Rolê fechado da Ana", "fechado"))).json;
  const roleCancelar = (await checar("A3", "Ana cria rolê que será cancelado", 201, c.ana.token, "POST", "/roles", rolePayload("Rolê que vai cair", "aberto"))).json;
  const baseEvento = {
    tipo: "moto_point", atracoes: ["musica_ao_vivo"], fotoCapaUrl: capaEvento,
    informacoes: "Chegar pelo portão 2",
    local: {lat: -26.9194, lng: -49.0661, endereco: "Rua Alberto Stein, Blumenau - SC", nome: "Vila Germânica"},
    acesso: "gratis", linkIngresso: null,
    dataHoraAbertura: daquiDias(4, 10), dataHoraEncerramento: daquiDias(4, 18),
  };
  const evento = (await checar("A4", "Ana cria evento aberto", 201, c.ana.token, "POST", "/eventos", {...baseEvento, titulo: "Moto point da Vila", participacao: "aberto"})).json;
  const eventoRestrito = (await checar("A5", "Ana cria evento restrito (fechado)", 201, c.ana.token, "POST", "/eventos", {...baseEvento, titulo: "Confraria restrita", participacao: "fechado"})).json;
  const inicio = Date.now() - 3_600_000;
  const tele = (await checar("A6", "Ana grava um traçado público", 201, c.ana.token, "POST", "/telemetria", {
    titulo: "Subida da serra", velocidadeMaxKmh: 78, velocidadeMediaKmh: 45, distanciaKm: 38.4,
    tempoSegundos: 3000, tempoMovimentoSegundos: 2700,
    iniciadoEm: new Date(inicio).toISOString(), encerradoEm: new Date(inicio + 3_000_000).toISOString(),
    pontoInicio: {lat: -25.43, lng: -49.27, nome: "Curitiba", endereco: ""},
    pontoFim: {lat: -25.47, lng: -48.83, nome: "Morretes", endereco: ""},
    tracado: "~jvmCvfpmHcCgDeBsCoAuB{@oAgAeBaB_EmB}Gu@kDaA{DsAgD",
    tracadoVelocidades: "", publica: true, amostrasTrecho: [],
  })).json;
  const caminhoFoto = `posts/${c.ana.uid}/foto-${sufixo}.jpg`;
  const urlFoto = await subirImagem(caminhoFoto, "foto-1.jpg");
  await espelharNoBucketAdmin(caminhoFoto, "foto-1.jpg");
  const foto = (await checar("A7", "Ana publica uma foto", 201, c.ana.token, "POST", "/posts", {
    fotoUrl: urlFoto, legenda: "Serra cedo 🌄",
  })).json.post;

  // ---------- Compartilhar ----------
  const r1 = await checar("S1", "Beto compartilha o rolê da Ana no story → 201", 201, c.beto.token, "POST", "/stories/compartilhar", {tipo: "role", id: role.id});
  const r1b = await checar("S2", "De novo (já está no story) → 200 e mesmo storyId", 200, c.beto.token, "POST", "/stories/compartilhar", {tipo: "role", id: role.id});
  conferir("S2a", "storyId igual ao da primeira vez", r1.json.storyId === r1b.json.storyId);
  await checar("S3", "Beto compartilha o evento → 201", 201, c.beto.token, "POST", "/stories/compartilhar", {tipo: "evento", id: evento.id});
  await checar("S4", "Beto compartilha o traçado → 201", 201, c.beto.token, "POST", "/stories/compartilhar", {tipo: "telemetria", id: tele.id});
  await checar("S5", "Rolê inexistente → 404", 404, c.beto.token, "POST", "/stories/compartilhar", {tipo: "role", id: "nao-existe"});
  await checar("S6", "Tipo inválido → 400", 400, c.beto.token, "POST", "/stories/compartilhar", {tipo: "local", id: "x"});
  await checar("S7", "Foto: POST /posts/:id/story (Beto) → 201", 201, c.beto.token, "POST", `/posts/${foto.id}/story`, {indice: 0});
  const r8 = await checar("S8", "5º story do dia (rolê fechado) → 201", 201, c.beto.token, "POST", "/stories/compartilhar", {tipo: "role", id: roleFechado.id});
  const r9 = await checar("S9", "6º story no dia → 429", 429, c.beto.token, "POST", "/stories/compartilhar", {tipo: "evento", id: eventoRestrito.id});
  conferir("S9a", "Mensagem do teto", r9.json.erro === "Você já postou 5 stories no seu perfil hoje", r9.json.erro);

  // ---------- O que quem assiste vê ----------
  const vista = (await api(c.caio.token, "GET", `/usuarios/${c.beto.uid}/stories`)).json.stories ?? [];
  conferir("V1", "Caio vê 5 stories do Beto (4 cards + 1 foto)", vista.length === 5, String(vista.length));
  const cardFechado = vista.find((s) => s.conteudo?.id === roleFechado.id);
  conferir("V2", "Rolê fechado: Caio (sem acesso) vê saidaOculta=true e sem o nome do posto",
    cardFechado?.conteudo?.saidaOculta === true && !JSON.stringify(cardFechado).includes("Graal"), JSON.stringify(cardFechado?.conteudo));
  const cardRole = vista.find((s) => s.conteudo?.id === role.id);
  conferir("V3", "Rolê aberto: Caio vê a saída completa", cardRole?.conteudo?.saidaOculta === false && cardRole?.conteudo?.saidaNome === "Posto Graal Barigui", JSON.stringify(cardRole?.conteudo));
  const fotoStory = vista.find((s) => s.publicacao?.id === foto.id);
  conferir("V4", "Foto de outra pessoa traz publicacao (Ver publicação)", fotoStory?.publicacao?.autorUid === c.ana.uid);

  // ---------- Notificações ----------
  const inboxAna = (await api(c.ana.token, "GET", "/notificacoes")).json.itens ?? [];
  const avisos = inboxAna.filter((n) => n.tipo === "story_compartilhado");
  conferir("N1", "Ana recebeu 5 avisos 'compartilhou seu …' (rolê aberto, evento, traçado, foto, rolê fechado) e nenhum duplicado",
    avisos.length === 5, avisos.map((n) => n.title).join(" | "));
  conferir("N2", "Texto do aviso do rolê", avisos.some((n) => n.title === `${c.beto.apelido} compartilhou seu rolê no story`));
  conferir("N3", "O aviso abre o story do Beto", avisos.every((n) => n.url === `/perfil/${c.beto.uid}?stories=1`), avisos[0]?.url);
  // Ana compartilhando o próprio item não avisa ninguém.
  const antes = ((await api(c.ana.token, "GET", "/notificacoes")).json.itens ?? []).length;
  await checar("N4", "Ana compartilha o próprio rolê → 201", 201, c.ana.token, "POST", "/stories/compartilhar", {tipo: "role", id: role.id});
  const depois = ((await api(c.ana.token, "GET", "/notificacoes")).json.itens ?? []).length;
  conferir("N5", "Autor compartilhando o próprio item não gera aviso", antes === depois, `${antes} → ${depois}`);

  // ---------- Cancelado some ----------
  await checar("X1", "Beto não tem mais vaga (teto) — Ana publica o rolê que vai cair no story dela", 201, c.ana.token, "POST", "/stories/compartilhar", {tipo: "role", id: roleCancelar.id});
  const antesCancel = (await api(c.caio.token, "GET", `/usuarios/${c.ana.uid}/stories`)).json.stories ?? [];
  conferir("X2", "Caio vê 2 stories da Ana antes de cancelar", antesCancel.length === 2, String(antesCancel.length));
  await checar("X3", "Ana cancela o rolê", 204, c.ana.token, "DELETE", `/roles/${roleCancelar.id}`);
  const depoisCancel = (await api(c.caio.token, "GET", `/usuarios/${c.ana.uid}/stories`)).json.stories ?? [];
  conferir("X4", "Depois de cancelar a story do rolê é pulada (resta 1)", depoisCancel.length === 1 && depoisCancel[0].conteudo?.id === role.id, String(depoisCancel.length));
  const resumo = (await api(c.caio.token, "GET", `/usuarios/${c.ana.uid}/stories?resumo=1`)).json;
  conferir("X5", "Resumo (anel verde) conta só as válidas", resumo.storiesAtivas === 1, JSON.stringify(resumo));

  await mkdir(SAIDA, {recursive: true});
  const tabela = checagens.map((x) => `| ${x.id} | ${x.descricao} | ${x.esperado} | ${x.obtido} | ${x.ok ? "✅" : "❌"} | ${x.erro ?? ""} |`).join("\n");
  const ok = checagens.every((x) => x.ok);
  await writeFile(path.join(SAIDA, "api-checagens.md"),
    `# SPEC 081 — checagens da API (emulador)\n\n${ok ? "Todas passaram." : "HÁ FALHAS."}\n\n| # | Checagem | Esperado | Obtido | OK | Obs |\n|---|---|---|---|---|---|\n${tabela}\n`);
  await writeFile(path.join(SAIDA, "contas.json"), JSON.stringify({
    senha: SENHA_TESTE,
    ana: c.ana.email, beto: c.beto.email, caio: c.caio.email,
    ids: {role: role.id, roleFechado: roleFechado.id, evento: evento.id, eventoRestrito: eventoRestrito.id, telemetria: tele.id, foto: foto.id},
  }, null, 2));
  console.log(ok ? "\nTUDO OK" : "\nFALHAS");
  process.exit(ok ? 0 : 1);
};
principal().catch((e) => { console.error(e); process.exit(1); });
