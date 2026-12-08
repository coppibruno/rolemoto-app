#!/usr/bin/env node
/**
 * Seed + checagens de curtir e responder comentário — SÓ para os emuladores
 * isolados (`firebase.integracao.json`, projeto demo-rolemoto). Nunca toca produção.
 *
 * Cria pilotos de teste, uma foto do perfil, uma foto no álbum de um clube e um
 * rolê (item do Início), com comentários, respostas e curtidas. Cada passo
 * confere o status HTTP e o resultado vai para `evidencias-comentarios/api-checagens.md`.
 * As contas ficam em `evidencias-comentarios/contas.json` (senha só de teste).
 *
 * Uso:  node scripts/seed-comentarios-local.mjs <pasta-com-imagens>
 *   (a pasta precisa de avatar-0..5.jpg e foto-1..3.jpg)
 */
import {readFile, writeFile, mkdir} from "node:fs/promises";
import path from "node:path";

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9109";
const FIRESTORE = "http://127.0.0.1:8181";
const STORAGE = "http://127.0.0.1:9209";
const BUCKET = "rolemoto-bc47f.firebasestorage.app";
const API = `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;
const SENHA_TESTE = "teste-local-comentarios";
const PASTA_IMG = process.argv[2];
const SAIDA = "evidencias-comentarios";
if (!PASTA_IMG) {
  console.error("Uso: node scripts/seed-comentarios-local.mjs <pasta-com-imagens>");
  process.exit(1);
}

const sufixo = Date.now().toString(36).slice(-4);
const PESSOAS = {
  admin: ["Admin Rolemoto", "admin"],
  lobo: ["Lucas Lobo", "lobo"],
  marina: ["Marina Costa", "marina"],
  rafa: ["Rafael Souza", "rafa_trail"],
  tati: ["Tatiana Reis", "tati"],
  fora: ["Felipe Fora", "felipe_fora"],
};

const checagens = [];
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
    method: "POST",
    headers: {"Content-Type": "image/jpeg", Authorization: "Bearer owner"},
    body: bytes,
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
    method: "PATCH",
    headers: {"Content-Type": "application/json", Authorization: "Bearer owner"},
    body: JSON.stringify({fields: campos}),
  });
  if (!res.ok) throw new Error(`PATCH ${colecao}/${id}: ${res.status} ${await res.text()}`);
};

const principal = async () => {
  const c = {};
  let i = 0;
  for (const [chave, [nome, apelido]] of Object.entries(PESSOAS)) {
    const email = `${chave}.${sufixo}@teste.local`;
    const conta = await entrar(email);
    const fotoUrl = await subirImagem(`avatars/${conta.uid}.jpg`, `avatar-${i % 6}.jpg`);
    i += 1;
    const criado = await api(conta.token, "POST", "/perfil", {
      nome, apelido: `${apelido}_${sufixo}`, moto: "Tracer 900", tipoMoto: null,
      pilotagem: "moderada", fotoUrl, garupaFrequente: false, tipoConta: "piloto",
    });
    if (![201, 409].includes(criado.status)) {
      throw new Error(`Perfil ${email}: ${criado.status} ${JSON.stringify(criado.json)}`);
    }
    c[chave] = {...conta, email, nome, apelido: `${apelido}_${sufixo}`};
  }
  await firestorePatch("users", c.admin.uid, {admin: {booleanValue: true}});
  // Lucas segue todo mundo e todo mundo segue o Lucas (Início dos dois lados).
  for (const outro of ["marina", "rafa", "tati", "fora"]) {
    await api(c.lobo.token, "POST", `/usuarios/${c[outro].uid}/seguir`);
    await api(c[outro].token, "POST", `/usuarios/${c.lobo.uid}/seguir`);
  }

  // ---------- Foto do perfil ----------
  const urlFoto = await subirImagem(`posts/${c.lobo.uid}/serra-${sufixo}.jpg`, "foto-1.jpg");
  const foto = (await checar("P1", "Lucas publica foto no perfil", 201, c.lobo.token, "POST", "/posts",
    {fotoUrl: urlFoto, legenda: "Amanhecer na Serra da Graciosa 🌄"})).json.post;
  const P = `/posts/${foto.id}`;
  const cMarina = (await checar("P2", "Marina comenta na foto do Lucas", 201, c.marina.token, "POST",
    `${P}/comentarios`, {texto: "Que foto! Qual horário vocês saíram?"})).json;
  conferir("P2a", "Comentário novo vem com curtidoPorMim=false, totalCurtidas=0, respostaA=null",
    cMarina.curtidoPorMim === false && cMarina.totalCurtidas === 0 && cMarina.respostaA === null);
  const cRafa = (await checar("P3", "Rafael comenta na foto", 201, c.rafa.token, "POST",
    `${P}/comentarios`, {texto: "Essa curva é a da Graciosa?"})).json;

  // Lucas (dono da foto) curte e responde — antes não dava.
  const like = await checar("P4", "Lucas curte o comentário da Marina", 201, c.lobo.token, "POST",
    `${P}/comentarios/${cMarina.id}/curtida`);
  conferir("P4a", "Resposta da curtida: curtido=true, totalCurtidas=1",
    like.json.curtido === true && like.json.totalCurtidas === 1, JSON.stringify(like.json));
  await checar("P5", "Curtir de novo é idempotente (200, total continua 1)", 200, c.lobo.token, "POST",
    `${P}/comentarios/${cMarina.id}/curtida`);
  await checar("P6", "Tati também curte o comentário da Marina", 201, c.tati.token, "POST",
    `${P}/comentarios/${cMarina.id}/curtida`);
  const resp = await checar("P7", "Lucas responde à Marina", 201, c.lobo.token, "POST", `${P}/comentarios`,
    {texto: "Saímos 5h30 do posto, pegamos o sol nascendo lá em cima", respostaA: cMarina.id});
  conferir("P7a", "Resposta liga ao comentário da Marina (respostaA.id/uid)",
    resp.json.respostaA?.id === cMarina.id && resp.json.respostaA?.uid === c.marina.uid,
    JSON.stringify(resp.json.respostaA));
  const resp2 = await checar("P8", "Marina responde à resposta do Lucas (sobe para a raiz)", 201, c.marina.token,
    "POST", `${P}/comentarios`, {texto: "Próxima eu vou junto!", respostaA: resp.json.id});
  conferir("P8a", "Resposta de resposta: raiz = comentário da Marina, respondido = Lucas",
    resp2.json.respostaA?.id === cMarina.id && resp2.json.respostaA?.uid === c.lobo.uid,
    JSON.stringify(resp2.json.respostaA));
  await checar("P9", "Marina curte a resposta do Lucas", 201, c.marina.token, "POST",
    `${P}/comentarios/${resp.json.id}/curtida`);
  await checar("P10", "Responder a comentário inexistente → 404", 404, c.rafa.token, "POST", `${P}/comentarios`,
    {texto: "x", respostaA: "nao-existe"});
  await checar("P11", "Curtir comentário inexistente → 404", 404, c.rafa.token, "POST",
    `${P}/comentarios/nao-existe/curtida`);
  const lista = await checar("P12", "Lista de comentários vista pela Tati", 200, c.tati.token, "GET",
    `${P}/comentarios`);
  const daMarina = (lista.json.itens ?? []).find((x) => x.id === cMarina.id);
  conferir("P12a", "Tati vê o comentário da Marina com 2 curtidas e curtidoPorMim=true",
    daMarina?.totalCurtidas === 2 && daMarina?.curtidoPorMim === true, JSON.stringify(daMarina));
  // Curtir e descurtir
  await checar("P13", "Rafael curte o próprio comentário? (pode; sem aviso)", 201, c.rafa.token, "POST",
    `${P}/comentarios/${cRafa.id}/curtida`);
  const desc = await checar("P14", "Rafael descurte", 200, c.rafa.token, "DELETE",
    `${P}/comentarios/${cRafa.id}/curtida`);
  conferir("P14a", "Descurtir volta o total para 0", desc.json.totalCurtidas === 0, JSON.stringify(desc.json));

  // Notificações
  const inbox = async (quem) => (await api(c[quem].token, "GET", "/notificacoes")).json.itens ?? [];
  const nMarina = await inbox("marina");
  conferir("N1", "Marina recebeu 'curtiu seu comentário' e 'respondeu ao seu comentário'",
    nMarina.some((n) => n.tipo === "curtida_comentario") &&
      nMarina.some((n) => n.tipo === "resposta_comentario"),
    nMarina.map((n) => n.title).join(" | "));
  const nLobo = await inbox("lobo");
  conferir("N2", "Lucas recebeu 'Marina respondeu ao seu comentário' (e não um 'comentou' repetido)",
    nLobo.some((n) => n.tipo === "resposta_comentario"), nLobo.map((n) => n.title).join(" | "));

  // ---------- Álbum do clube ----------
  const antigos = (await api(c.admin.token, "GET", "/admin/motoclubes?status=ativo")).json.itens ?? [];
  for (const antigo of antigos) await api(c.admin.token, "POST", `/admin/motoclubes/${antigo.id}/arquivar`);
  const brasao = await subirImagem(`motoclubes/${c.admin.uid}/brasao-${sufixo}.jpg`, "avatar-0.jpg");
  const clube = (await checar("C1", "Admin cadastra Lobos da Serra (líder Lucas)", 201, c.admin.token, "POST",
    "/admin/motoclubes", {
      nome: `Lobos da Serra ${sufixo.toUpperCase()}`, sigla: "LDS", brasaoUrl: brasao, cidade: "Curitiba",
      uf: "PR", sedeLat: -25.4284, sedeLng: -49.2733, liderId: c.lobo.uid,
    })).json;
  for (const quem of ["marina", "tati"]) {
    await api(c.lobo.token, "POST", `/motoclubes/${clube.slug}/convites`, {usuarioId: c[quem].uid});
    const conv = ((await api(c[quem].token, "GET", "/motoclube/convites")).json.itens ?? [])[0];
    await checar("C2", `${c[quem].nome} entra no clube`, 200, c[quem].token, "PATCH",
      `/motoclube/convites/${conv?.id ?? "x"}`, {acao: "aceitar"});
  }
  const urlClube = await subirImagem(`posts/${c.marina.uid}/clube-${sufixo}.jpg`, "foto-3.jpg");
  const fotoClube = (await checar("C3", "Marina publica foto no álbum do clube", 201, c.marina.token, "POST",
    "/posts", {fotoUrl: urlClube, legenda: "Comboio LDS no pôr do sol", marca: {tipo: "motoclube", id: clube.id}})).json.post;
  const PC = `/posts/${fotoClube.id}`;
  const cTati = (await checar("C4", "Tati (membro) comenta na foto do clube", 201, c.tati.token, "POST",
    `${PC}/comentarios`, {texto: "Melhor rolê do ano 🔥"})).json;
  await checar("C5", "Lucas (líder) curte o comentário da Tati", 201, c.lobo.token, "POST",
    `${PC}/comentarios/${cTati.id}/curtida`);
  await checar("C6", "Marina (dona da foto) responde à Tati", 201, c.marina.token, "POST", `${PC}/comentarios`,
    {texto: "Bora repetir em janeiro!", respostaA: cTati.id});
  await checar("C7", "Quem não é membro não curte comentário do clube (403)", 403, c.fora.token, "POST",
    `${PC}/comentarios/${cTati.id}/curtida`);
  await checar("C8", "Quem não é membro não responde no clube (403)", 403, c.fora.token, "POST",
    `${PC}/comentarios`, {texto: "x", respostaA: cTati.id});

  // ---------- Item do Início (rolê) ----------
  const amanha = new Date(Date.now() + 26 * 3600_000).toISOString();
  const role = (await checar("R1", "Lucas cria um rolê (vira item no Início)", 201, c.lobo.token, "POST", "/roles", {
    titulo: "Bate e volta Morretes — barreado", descricao: "Saída cedo, ritmo de passeio.",
    fotoCapaUrl: await subirImagem(`roles/capas/${c.lobo.uid}/morretes-${sufixo}.jpg`, "foto-2.jpg"),
    ritmo: "moderada", dataHoraSaida: amanha,
    localSaida: {lat: -25.4284, lng: -49.2733, endereco: "Praça do Japão, Curitiba", nome: "Praça do Japão"},
    paradas: [], destinoFinal: {lat: -25.4744, lng: -48.8341, endereco: "Morretes", nome: "Morretes"},
    acesso: "aberto",
  })).json;
  const A = `/atividades/role_criado_${role.id}`;
  const cr = (await checar("R2", "Rafael comenta no rolê do Lucas", 201, c.rafa.token, "POST", `${A}/comentarios`,
    {texto: "Tô dentro! Alguém tem lugar de garupa?"})).json;
  await checar("R3", "Tati curte o comentário do Rafael", 201, c.tati.token, "POST",
    `${A}/comentarios/${cr.id}/curtida`);
  await checar("R4", "Tati responde ao Rafael", 201, c.tati.token, "POST", `${A}/comentarios`,
    {texto: "Eu vou de garupa com o Lucas 😄", respostaA: cr.id});

  await mkdir(SAIDA, {recursive: true});
  const ok = checagens.filter((x) => x.ok).length;
  const md = [
    "# Curtir e responder comentário — checagens de API (emulador isolado)",
    "",
    `Rodada \`${sufixo}\` · **${ok}/${checagens.length} ok**`,
    "",
    "| # | Checagem | Esperado | Obtido | |",
    "|---|---|---|---|---|",
    ...checagens.map((x) =>
      `| ${x.id} | ${x.descricao}${x.erro ? ` <br><sub>${String(x.erro).replaceAll("|", "/")}</sub>` : ""} | ${x.esperado} | ${x.obtido} | ${x.ok ? "✅" : "❌"} |`),
    "",
  ].join("\n");
  await writeFile(path.join(SAIDA, "api-checagens.md"), md);
  await writeFile(path.join(SAIDA, "contas.json"), JSON.stringify({
    senha: SENHA_TESTE,
    contas: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, {email: v.email, uid: v.uid, apelido: v.apelido}])),
    fotoPerfil: foto.id, fotoClube: fotoClube.id, clubeSlug: clube.slug,
    atividadeRole: `role_criado_${role.id}`, comentarioMarina: cMarina.id, comentarioRafaFoto: cRafa.id,
  }, null, 2));
  console.log(`\n${ok}/${checagens.length} ok`);
  if (ok !== checagens.length) process.exitCode = 1;
};

await principal();
