#!/usr/bin/env node
/**
 * Seed + roteiro de checagem da SPEC 078 (motoclube) — SÓ para os emuladores
 * isolados (`firebase.integracao.json`, projeto demo-rolemoto). Nunca toca produção.
 *
 * Cria contas de teste (senha em SENHA_TESTE), cadastra clubes pelo admin,
 * convida/aceita/recusa, cargos, rolês do clube (um realizado e um exclusivo),
 * fotos na galeria, denúncia, transferência, saída, arquivamento e conta apagada.
 * Cada passo confere o status HTTP esperado e o resultado vai para
 * `evidencias-motoclube/api-checagens.md`.
 *
 * Uso:  node scripts/seed-motoclube-local.mjs <pasta-com-imagens>
 *   (a pasta precisa de brasao-*.jpg, capa-*.jpg, avatar-N.jpg e foto-N.jpg)
 * Front: Next apontando para os emuladores isolados; entrar com lobo@teste.local.
 */
import {readFile, writeFile, mkdir} from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9109";
const FIRESTORE = "http://127.0.0.1:8181";
const STORAGE = "http://127.0.0.1:9209";
const BUCKET = "rolemoto-bc47f.firebasestorage.app";
const API = `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;
const SENHA_TESTE = "teste-local-078";
const PASTA_IMG = process.argv[2];
if (!PASTA_IMG) {
  console.error("Uso: node scripts/seed-motoclube-local.mjs <pasta-com-imagens>");
  process.exit(1);
}

const sufixo = Date.now().toString(36).slice(-4);
const USUARIOS = [
  ["admin", "Admin Rolemoto", "admin_078", "Tiger 900"],
  ["lobo", "Lucas Lobo", "lobo", "BMW R 1250 GS"],
  ["marina", "Marina Costa", "marina", "Tracer 900"],
  ["rafa", "Rafael Souza", "rafa_trail", "XRE 300"],
  ["tati", "Tatiana Reis", "tati", "Africa Twin"],
  ["bruno", "Bruno Alves", "bruno_mt", "MT-07"],
  ["carla", "Carla Nunes", "carla", ""],
  ["vitor", "Vitor Hugo", "vitor", "Harley Fat Boy"],
  ["fora", "Felipe Fora", "felipe_fora", "CB 500X"],
  ["aguia", "André Águia", "andre_aguia", "Versys 650"],
  ["joana", "Joana Prado", "joana", "Ninja 400"],
  ["kiko", "Kiko Mendes", "kiko", "Duke 390"],
  ["paulo", "Paulo Corvo", "paulo_corvo", "Vulcan S"],
  ["gabi", "Gabi Trovão", "gabi_trovao", "CB 650R"],
].map(([chave, nome, apelido, moto], i) => ({
  chave,
  nome,
  apelido: `${apelido}_${sufixo}`,
  moto,
  email: `${chave}.${sufixo}@teste.local`,
  avatar: `avatar-${i}.jpg`,
  tipoConta: chave === "carla" ? "mochilinha" : "piloto",
}));

const checagens = [];
const json = async (res) => {
  const texto = await res.text();
  try {
    return texto ? JSON.parse(texto) : {};
  } catch {
    return {texto};
  }
};

const entrar = async ({email}) => {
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

/** Chama a API e registra a checagem (status esperado). */
const checar = async (id, descricao, esperado, token, metodo, caminho, body) => {
  const r = await api(token, metodo, caminho, body);
  const ok = Array.isArray(esperado) ? esperado.includes(r.status) : r.status === esperado;
  checagens.push({id, descricao, esperado, obtido: r.status, ok, erro: r.json?.erro ?? ""});
  console.log(`${ok ? "✅" : "❌"} [${id}] ${descricao} → ${r.status}${r.json?.erro ? ` (${r.json.erro})` : ""}`);
  return r;
};

const conferir = (id, descricao, condicao, detalhe = "") => {
  checagens.push({id, descricao, esperado: "verdadeiro", obtido: String(condicao), ok: Boolean(condicao), erro: detalhe});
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
  // Token de download, como o getDownloadURL do app (a <img> não manda auth).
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

const ponto = (lat, lng, nome) => ({lat, lng, endereco: nome, nome});
const CURITIBA = ponto(-25.4284, -49.2733, "Praça do Japão, Curitiba");
const MORRETES = ponto(-25.4744, -48.8341, "Morretes");
const LAPA = ponto(-25.7697, -49.7158, "Lapa");
const BALSA = ponto(-25.5427, -49.0711, "Estrada da Graciosa");

const role = (titulo, horasAte, destino, capa, extra = {}) => ({
  titulo,
  descricao: "Encontro 15 min antes, tanque cheio. Ritmo de grupo.",
  fotoCapaUrl: capa,
  ritmo: "moderada",
  dataHoraSaida: new Date(Date.now() + horasAte * 3600_000).toISOString(),
  localSaida: CURITIBA,
  paradas: [],
  destinoFinal: destino,
  acesso: "aberto",
  localizacaoAoVivo: false,
  ...extra,
});

const principal = async () => {
  const c = {};
  for (const u of USUARIOS) {
    const conta = await entrar(u);
    const fotoUrl = await subirImagem(`avatars/${conta.uid}.jpg`, u.avatar);
    const criado = await api(conta.token, "POST", "/perfil", {
      nome: u.nome,
      apelido: u.apelido,
      moto: u.moto,
      tipoMoto: null,
      pilotagem: "moderada",
      fotoUrl,
      garupaFrequente: false,
      tipoConta: u.tipoConta,
    });
    if (![201, 409].includes(criado.status)) {
      throw new Error(`Perfil de ${u.email}: ${criado.status} ${JSON.stringify(criado.json)}`);
    }
    if (u.chave !== "fora") {
      await api(conta.token, "PUT", "/perfil", {...criado.json, cidade: "Curitiba - PR", fotoUrl});
    }
    c[u.chave] = {...conta, ...u};
  }
  await firestorePatch("users", c.admin.uid, {admin: {booleanValue: true}});

  // Emulador: arquiva os clubes de rodadas anteriores para a tela ficar limpa.
  const antigos = (await api(c.admin.token, "GET", "/admin/motoclubes?status=ativo")).json.itens ?? [];
  for (const antigo of antigos) {
    await api(c.admin.token, "POST", `/admin/motoclubes/${antigo.id}/arquivar`);
  }

  // Seguir (para a lista "Quem eu sigo" e o feed de atividades)
  for (const alvo of ["lobo", "marina", "rafa", "tati"]) {
    await api(c.fora.token, "POST", `/usuarios/${c[alvo].uid}/seguir`);
  }
  for (const alvo of ["marina", "rafa", "bruno", "vitor", "joana", "kiko", "fora"]) {
    await api(c.lobo.token, "POST", `/usuarios/${c[alvo].uid}/seguir`);
  }
  for (const alvo of ["lobo", "rafa"]) {
    await api(c.marina.token, "POST", `/usuarios/${c[alvo].uid}/seguir`);
  }

  const img = {};
  for (const n of ["brasao-lobos", "brasao-aguias", "brasao-corvos", "brasao-trovao", "capa-lobos", "capa-aguias"]) {
    img[n] = await subirImagem(`motoclubes/${c.admin.uid}/${n}-${sufixo}.jpg`, `${n}.jpg`);
  }

  // ---------- MC3 / MC5 — admin ----------
  const cadastroLobos = {
    nome: `Lobos da Serra ${sufixo.toUpperCase()}`,
    sigla: "LDS",
    brasaoUrl: img["brasao-lobos"],
    capaUrl: img["capa-lobos"],
    cidade: "Curitiba",
    uf: "PR",
    sedeLat: -25.4284,
    sedeLng: -49.2733,
    anoFundacao: 2009,
    descricao: "Clube de estrada de Curitiba. Rolês de serra todo fim de semana, " +
      "café na Graciosa e viagem longa uma vez por mês. Respeito, irmandade e asfalto.",
    instagram: "@lobosdaserra",
    liderId: c.lobo.uid,
  };
  await checar("MC3", "Não admin cadastra clube", 403, c.lobo.token, "POST", "/admin/motoclubes", cadastroLobos);
  const lobos = (await checar("MC3", "Admin cadastra Lobos da Serra (líder Lucas)", 201, c.admin.token, "POST", "/admin/motoclubes", cadastroLobos)).json;
  await checar("MC3", "Líder que já tem clube não lidera outro (409)", 409, c.admin.token, "POST", "/admin/motoclubes",
    {...cadastroLobos, nome: "Outro Clube", sigla: "OC"});
  const aguias = (await checar("MC3", "Admin cadastra Águias do Sul", 201, c.admin.token, "POST", "/admin/motoclubes", {
    nome: `Águias do Sul ${sufixo.toUpperCase()}`, sigla: "ADS", brasaoUrl: img["brasao-aguias"], capaUrl: img["capa-aguias"],
    cidade: "Florianópolis", uf: "SC", sedeLat: -27.5954, sedeLng: -48.548, anoFundacao: 1998,
    descricao: "Litoral catarinense.", liderId: c.aguia.uid,
  })).json;
  const corvos = (await checar("MC3", "Admin cadastra Corvos MC", 201, c.admin.token, "POST", "/admin/motoclubes", {
    nome: `Corvos MC ${sufixo.toUpperCase()}`, sigla: "CMC", brasaoUrl: img["brasao-corvos"], cidade: "Porto Alegre", uf: "RS",
    sedeLat: -30.0346, sedeLng: -51.2177, liderId: c.paulo.uid,
  })).json;
  const trovao = (await checar("MC3", "Admin cadastra Trovão MC", 201, c.admin.token, "POST", "/admin/motoclubes", {
    nome: `Trovão MC ${sufixo.toUpperCase()}`, sigla: "TRV", brasaoUrl: img["brasao-trovao"], cidade: "Londrina", uf: "PR",
    sedeLat: -23.3045, sedeLng: -51.1696, liderId: c.gabi.uid,
  })).json;
  const L = lobos.slug;

  // ---------- MC4 — página pública ----------
  await checar("MC4", "Página do clube abre para qualquer logado", 200, c.fora.token, "GET", `/motoclubes/${L}`);
  await checar("MC4", "Slug inexistente dá 404", 404, c.fora.token, "GET", "/motoclubes/nao-existe-xyz");

  // ---------- MC7 — convites ----------
  const convidar = (alvo, esperado = 201, desc) =>
    checar("MC7", desc ?? `Líder convida ${c[alvo].nome}`, esperado, c.lobo.token, "POST", `/motoclubes/${L}/convites`, {usuarioId: c[alvo].uid});
  await checar("MC7", "Membro comum não convida (403)", 403, c.fora.token, "POST", `/motoclubes/${L}/convites`, {usuarioId: c.rafa.uid});
  for (const a of ["marina", "rafa", "tati", "bruno", "carla", "vitor", "joana", "kiko"]) await convidar(a);
  await convidar("marina", 409, "Convite repetido pendente dá 409");
  await convidar("aguia", 409, "Convidar quem já é de outro clube dá 409");
  // Convite da Águias para a Tati (para mostrar o aviso de vários convites)
  await checar("MC7", "Águias também convida Tati", 201, c.aguia.token, "POST", `/motoclubes/${aguias.slug}/convites`, {usuarioId: c.tati.uid});
  await checar("MC7", "Águias convida Felipe (fica pendente para a tela)", 201, c.aguia.token, "POST", `/motoclubes/${aguias.slug}/convites`, {usuarioId: c.fora.uid});
  await checar("MC7", "Corvos convida Felipe (2º convite pendente)", 201, c.paulo.token, "POST", `/motoclubes/${corvos.slug}/convites`, {usuarioId: c.fora.uid});

  const convitesDe = async (quem) => (await api(c[quem].token, "GET", "/motoclube/convites")).json.itens ?? [];
  const responder = async (quem, acao, esperado = 200, clubeSlug = L, desc) => {
    const conv = (await convitesDe(quem)).find((x) => x.motoclube.slug === clubeSlug);
    return checar("MC7", desc ?? `${c[quem].nome} ${acao === "aceitar" ? "aceita" : "recusa"}`, esperado, c[quem].token,
      "PATCH", `/motoclube/convites/${conv?.id ?? "x"}`, {acao});
  };
  for (const a of ["marina", "rafa", "carla", "vitor", "joana"]) await responder(a, "aceitar");
  await responder("bruno", "recusar");
  await convidar("bruno", 201, "Depois da recusa, o líder convida de novo sem espera");
  await responder("bruno", "aceitar", 200, L, "Bruno aceita o segundo convite");
  await responder("tati", "aceitar", 200, L, "Tati aceita Lobos (tinha 2 convites)");
  const tatiDepois = await convitesDe("tati");
  conferir("MC7", "Aceitar cancelou o convite da Águias para a Tati", tatiDepois.length === 0, `pendentes: ${tatiDepois.length}`);

  // Convite expirado (forçado no banco) não aceita
  const kikoConv = (await convitesDe("kiko"))[0];
  await firestorePatch("convitesmotoclube", kikoConv.id, {expiraEm: {timestampValue: new Date(Date.now() - 1000).toISOString()}});
  await checar("MC7", "Convite com mais de 30 dias não aceita (409)", 409, c.kiko.token, "PATCH", `/motoclube/convites/${kikoConv.id}`, {acao: "aceitar"});
  await convidar("kiko", 201, "Kiko recebe convite novo depois do expirado");
  await responder("kiko", "aceitar");

  // ---------- MC8 — membros, cargo, saída ----------
  const cargo = (alvo, valor) => checar("MC8", `Cargo de ${c[alvo].nome}: ${valor}`, 200, c.lobo.token, "PATCH", `/motoclubes/${L}/membros/${c[alvo].uid}`, {cargo: valor});
  await cargo("marina", "Vice-presidente");
  await cargo("rafa", "Road captain");
  await cargo("tati", "Tesoureira");
  await checar("MC8", "Cargo com mais de 30 caracteres dá 400", 400, c.lobo.token, "PATCH", `/motoclubes/${L}/membros/${c.rafa.uid}`, {cargo: "x".repeat(31)});
  await checar("MC8", "Não líder não edita cargo (403)", 403, c.marina.token, "PATCH", `/motoclubes/${L}/membros/${c.rafa.uid}`, {cargo: "x"});
  await checar("MC8", "Não líder não remove (403)", 403, c.marina.token, "DELETE", `/motoclubes/${L}/membros/${c.rafa.uid}`);
  await checar("MC8", "Líder não sai sem transferir (409)", 409, c.lobo.token, "DELETE", `/motoclubes/${L}/membros/${c.lobo.uid}`);
  await checar("MC8", "Líder edita descrição/Instagram do clube", 200, c.lobo.token, "PATCH", `/motoclubes/${L}`, {instagram: "lobos.da.serra"});
  await checar("MC8", "Líder não muda o nome (campo de admin ignorado)", 200, c.lobo.token, "PATCH", `/motoclubes/${L}`, {nome: "Hackeado"});
  const pag = (await api(c.fora.token, "GET", `/motoclubes/${L}`)).json;
  conferir("MC8", "Nome continua o do cadastro", pag.nome === cadastroLobos.nome, pag.nome);

  // Águias: transferência e último membro saindo arquiva
  await checar("MC7", "André convida Joana? (já é LDS → 409)", 409, c.aguia.token, "POST", `/motoclubes/${aguias.slug}/convites`, {usuarioId: c.joana.uid});
  // Trovão: transferência
  await checar("MC7", "Trovão convida Paulo? (já é CMC → 409)", 409, c.gabi.token, "POST", `/motoclubes/${trovao.slug}/convites`, {usuarioId: c.paulo.uid});

  // ---------- MC18/MC19 — rolês do clube ----------
  const capaRole = await subirImagem(`roles/capas/${c.lobo.uid}/graciosa-${sufixo}.jpg`, "foto-0.jpg");
  const capaRole2 = await subirImagem(`roles/capas/${c.lobo.uid}/lapa-${sufixo}.jpg`, "foto-2.jpg");
  const capaRole3 = await subirImagem(`roles/capas/${c.lobo.uid}/morretes-${sufixo}.jpg`, "foto-4.jpg");
  await checar("MC18", "Membro comum não marca rolê do clube (403)", 403, c.marina.token, "POST", "/roles",
    role("Rolê falso", 30, MORRETES, capaRole, {motoclubeId: lobos.id}));
  const realizado = (await checar("MC18", "Líder cria rolê do clube (vai virar realizado)", 201, c.lobo.token, "POST", "/roles",
    role("Estrada da Graciosa — café colonial", 3, BALSA, capaRole, {motoclubeId: lobos.id}))).json;
  const exclusivo = (await checar("MC18", "Líder cria rolê exclusivo (soMembros)", 201, c.lobo.token, "POST", "/roles",
    role("Bate e volta Lapa — só membros", 50, LAPA, capaRole2, {motoclubeId: lobos.id, soMembros: true}))).json;
  const aberto = (await checar("MC18", "Líder cria rolê do clube aberto a todos", 201, c.lobo.token, "POST", "/roles",
    role("Descida para Morretes — barreado", 98, MORRETES, capaRole3, {motoclubeId: lobos.id}))).json;
  for (const a of ["marina", "rafa", "tati", "bruno"]) {
    await checar("MC18", `${c[a].nome} entra no rolê da Graciosa`, 201, c[a].token, "POST", `/roles/${realizado.id}/participacao`);
  }
  for (const a of ["marina", "rafa", "vitor"]) {
    await checar("MC18", `${c[a].nome} entra no rolê exclusivo`, 201, c[a].token, "POST", `/roles/${exclusivo.id}/participacao`);
  }
  await checar("MC18", "Quem não é membro não entra no rolê exclusivo (403)", 403, c.fora.token, "POST", `/roles/${exclusivo.id}/participacao`);
  const feedFora = (await api(c.fora.token, "GET", "/roles?lat=-25.43&lng=-49.27&raioKm=100")).json;
  const idsFora = Array.isArray(feedFora) ? feedFora.map((r) => r.id) : [];
  conferir("MC18", "Rolê exclusivo some do feed de quem é de fora", !idsFora.includes(exclusivo.id), `feed tem ${idsFora.length} rolês`);
  const feedMembro = (await api(c.joana.token, "GET", "/roles?lat=-25.43&lng=-49.27&raioKm=100")).json;
  const idsMembro = Array.isArray(feedMembro) ? feedMembro.map((r) => r.id) : [];
  conferir("MC18", "Membro vê o rolê exclusivo no feed", idsMembro.includes(exclusivo.id), `feed tem ${idsMembro.length} rolês`);
  const detFora = (await api(c.fora.token, "GET", `/roles/${exclusivo.id}`)).json;
  conferir("MC18", "GET /roles/:id para quem é de fora traz só 'exclusivoMotoclube'", Boolean(detFora.exclusivoMotoclube) && !detFora.localSaida, JSON.stringify(detFora.exclusivoMotoclube ?? {}));

  // Torna a Graciosa "realizada": saída há 3 h e o líder encerra.
  await firestorePatch("roles", realizado.id, {dataHoraSaida: {timestampValue: new Date(Date.now() - 3 * 3600_000).toISOString()}});
  await checar("MC19", "Líder encerra a Graciosa (vira realizado)", 200, c.lobo.token, "POST", `/roles/${realizado.id}/encerrar`);
  const stats = (await api(c.fora.token, "GET", `/motoclubes/${L}`)).json;
  conferir("MC19", "Rolês realizados = 1 e km juntos > 0", stats.totalRolesRealizados === 1 && stats.kmJuntos > 0,
    `realizados=${stats.totalRolesRealizados}, km=${stats.kmJuntos}`);

  // Vitor sai: perde a confirmação no rolê exclusivo futuro
  await checar("MC8", "Vitor sai do clube", 200, c.vitor.token, "DELETE", `/motoclubes/${L}/membros/${c.vitor.uid}`);
  const partVitor = (await api(c.vitor.token, "GET", `/roles/${exclusivo.id}/participacao`));
  conferir("MC18", "Quem sai perde a confirmação no rolê exclusivo futuro", partVitor.status === 404 || !partVitor.json?.aceito, `status ${partVitor.status}`);

  // ---------- MC15/MC16 — galeria ----------
  const fotoClube = async (quem, arquivo, legenda) => {
    const url = await subirImagem(`posts/${c[quem].uid}/${arquivo.replace(".jpg", "")}-${sufixo}.jpg`, arquivo);
    return checar("MC15", `${c[quem].nome} publica foto no clube`, 201, c[quem].token, "POST", "/posts",
      {fotoUrl: url, legenda, marca: {tipo: "motoclube", id: lobos.id}});
  };
  const f1 = (await fotoClube("lobo", "foto-1.jpg", "Serra do Mar no amanhecer 🌄")).json.post;
  await fotoClube("marina", "foto-3.jpg", "Parada na Graciosa");
  await fotoClube("rafa", "foto-5.jpg", "Barro até o joelho");
  const f4 = (await fotoClube("tati", "foto-4.jpg", "Comboio LDS")).json.post;
  const urlFora = await subirImagem(`posts/${c.fora.uid}/intruso-${sufixo}.jpg`, "foto-2.jpg");
  await checar("MC15", "Quem não é membro não publica no clube (403)", 403, c.fora.token, "POST", "/posts",
    {fotoUrl: urlFora, legenda: "", marca: {tipo: "motoclube", id: lobos.id}});
  await checar("MC15", "Quem não é membro não curte (403)", 403, c.fora.token, "POST", `/atividades/foto_${f1.id}/curtida`);
  await checar("MC15", "Quem não é membro não comenta (403)", 403, c.fora.token, "POST", `/posts/${f1.id}/comentarios`, {texto: "top"});
  await checar("MC15", "Quem não é membro não manda para o story (403)", 403, c.fora.token, "POST", `/posts/${f1.id}/story`);
  await checar("MC15", "Membro curte a foto do clube", [200, 201], c.marina.token, "POST", `/atividades/foto_${f1.id}/curtida`);
  await checar("MC15", "Membro comenta a foto do clube", 201, c.marina.token, "POST", `/posts/${f1.id}/comentarios`, {texto: "Que luz! Bora repetir sábado."});
  // No emulador a cópia para o story dá 500 até em foto sem marca (Storage emulado);
  // aqui só conferimos que o membro passa da trava de membro (não recebe 403).
  const storyMembro = await api(c.rafa.token, "POST", `/posts/${f1.id}/story`);
  conferir("MC15", "Membro passa da trava do story (não é 403)", storyMembro.status !== 403,
    `status ${storyMembro.status}${storyMembro.status === 500 ? " (cópia no Storage emulado; igual em foto sem marca)" : ""}`);
  const detFotoFora = (await api(c.fora.token, "GET", `/posts/${f1.id}`)).json;
  conferir("MC16", "Quem é de fora vê a foto com podeInteragir=false", detFotoFora.podeInteragir === false, `podeInteragir=${detFotoFora.podeInteragir}`);
  const fotoExtra = (await fotoClube("bruno", "foto-0.jpg", "Foto repetida")).json.post;
  await checar("MC15", "Líder apaga foto de outro membro", 204, c.lobo.token, "DELETE", `/posts/${fotoExtra.id}`);
  await checar("MC15", "Membro comum não apaga foto de outro (403)", 403, c.marina.token, "DELETE", `/posts/${f4.id}`);

  // ---------- MC17 — denúncia ----------
  await checar("MC17", "Denunciar clube cai na fila", 201, c.fora.token, "POST", "/denuncias",
    {alvoTipo: "motoclube", alvoId: corvos.id, motivo: "spam", detalhes: "Teste da SPEC 078"});

  // ---------- MC8 — transferência e arquivamento automático ----------
  await checar("MC7", "Gabi (Trovão) convida Kiko? (já é LDS → 409)", 409, c.gabi.token, "POST", `/motoclubes/${trovao.slug}/convites`, {usuarioId: c.kiko.uid});
  await checar("MC8", "Último membro do Trovão sai → clube arquivado", 200, c.gabi.token, "DELETE", `/motoclubes/${trovao.slug}/membros/${c.gabi.uid}`);
  await checar("MC4", "Clube arquivado dá 404", 404, c.fora.token, "GET", `/motoclubes/${trovao.slug}`);

  // ---------- MC11 — conta apagada do líder ----------
  await checar("MC11", "Líder do Corvos apaga a conta", 204, c.paulo.token, "DELETE", "/perfil");
  const adminLista = (await api(c.admin.token, "GET", "/admin/motoclubes?status=ativo")).json;
  const corvosAdmin = (adminLista.itens ?? []).find((x) => x.id === corvos.id);
  conferir("MC11", "Clube do líder apagado fica 'sem líder'", corvosAdmin?.semLider === true, `totalSemLider=${adminLista.totalSemLider}`);

  // Transferência no Águias: André convida e passa a liderança
  // (Felipe fica com convite pendente para a tela de convites)

  // ---------- MC12/MC13/MC14 ----------
  const perfilMarina = (await api(c.fora.token, "GET", `/usuarios/${c.marina.uid}`)).json;
  conferir("MC12", "Perfil público traz o selo do clube", perfilMarina.motoclube?.sigla === "LDS", JSON.stringify(perfilMarina.motoclube ?? null));
  const busca = (await api(c.fora.token, "GET", `/usuarios/busca?q=${encodeURIComponent("Marina")}`)).json;
  const linhaMarina = (busca.itens ?? []).find((x) => x.uid === c.marina.uid);
  conferir("MC12", "Busca de piloto traz o brasão ao lado do nome", linhaMarina?.motoclube?.sigla === "LDS");
  const descoberta = (await api(c.fora.token, "GET", "/motoclubes?lat=-25.43&lng=-49.27")).json;
  const ordem = (descoberta.itens ?? []).map((x) => x.sigla);
  conferir("MC14", "Descoberta ordena por distância (LDS antes de ADS e CMC)", ordem.indexOf("LDS") < ordem.indexOf("ADS"), ordem.join(", "));
  const porSigla = (await api(c.fora.token, "GET", "/motoclubes?busca=ads")).json;
  conferir("MC14", "Busca por sigla acha o clube", (porSigla.itens ?? []).some((x) => x.sigla === "ADS"));
  const feed = (await api(c.fora.token, "GET", "/feed/amigos")).json;
  const entradas = (feed.itens ?? []).filter((x) => x.tipo === "entrada_motoclube");
  conferir("MC13", "Entrar no clube gera atividade para os seguidores", entradas.length > 0, `${entradas.length} atividade(s)`);

  // ---------- MC9 — inbox ----------
  const inboxTati = (await api(c.tati.token, "GET", "/notificacoes")).json;
  const tiposTati = (inboxTati.itens ?? []).map((x) => x.tipo);
  conferir("MC9", "Convite gera linha na inbox (mesmo sem token)", tiposTati.includes("convite_motoclube"));
  const inboxLobo = (await api(c.lobo.token, "GET", "/notificacoes")).json;
  conferir("MC9", "Aceite avisa o líder na inbox", (inboxLobo.itens ?? []).some((x) => x.tipo === "convite_motoclube" && /aceitou/.test(x.body)));
  const inboxMarina = (await api(c.marina.token, "GET", "/notificacoes")).json;
  conferir("MC19", "Novo rolê do clube avisa os membros", (inboxMarina.itens ?? []).some((x) => x.tipo === "role_motoclube"));

  // Checagem de transferência por último (não muda o líder dos Lobos)
  await checar("MC8", "Transferência: André (ADS) passa para Felipe? (não é membro → 404)", 404, c.aguia.token, "POST", `/motoclubes/${aguias.slug}/lideranca`, {usuarioId: c.fora.uid});

  const aprovadas = checagens.filter((x) => x.ok).length;
  console.log(`\n${aprovadas}/${checagens.length} checagens ok`);

  const pasta = path.resolve("evidencias-motoclube");
  await mkdir(pasta, {recursive: true});
  const linhas = [
    "# SPEC 078 — checagens da API no emulador",
    "",
    `Rodado em ${new Date().toLocaleString("pt-BR", {timeZone: "America/Sao_Paulo"})} com \`node scripts/seed-motoclube-local.mjs\`.`,
    `Resultado: **${aprovadas}/${checagens.length}** ok.`,
    "",
    "| ID | Checagem | Esperado | Obtido | |",
    "|----|----------|----------|--------|--|",
    ...checagens.map((x) => `| ${x.id} | ${x.descricao}${x.erro ? ` <br><sub>${String(x.erro).replace(/\|/g, "/")}</sub>` : ""} | ${x.esperado} | ${x.obtido} | ${x.ok ? "✅" : "❌"} |`),
    "",
  ];
  await writeFile(path.join(pasta, "api-checagens.md"), linhas.join("\n"));
  // Contas de teste ficam fora do repo (têm a senha de teste).
  const arquivoContas = path.join(os.tmpdir(), "seed-motoclube-contas.json");
  console.log(`Contas de teste: ${arquivoContas}`);
  await writeFile(arquivoContas, JSON.stringify({
    senha: SENHA_TESTE,
    slug: L,
    clubes: {lobos: lobos.slug, aguias: aguias.slug, corvos: corvos.slug},
    roles: {realizado: realizado.id, exclusivo: exclusivo.id, aberto: aberto.id},
    fotos: {f1: f1.id, autorF1: c.lobo.uid},
    contas: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, {email: v.email, uid: v.uid}])),
  }, null, 2));
  if (aprovadas !== checagens.length) process.exitCode = 1;
};

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
