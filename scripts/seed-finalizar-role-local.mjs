#!/usr/bin/env node
/**
 * Seed + checagens do "Finalizar meu rolê" — SÓ para os emuladores isolados
 * (`firebase.integracao.json`, projeto demo-rolemoto). Nunca toca produção.
 *
 * Cria líder (verificado para localização ao vivo) e dois pilotos, um rolê
 * com localização ao vivo já iniciado e os dois pilotos compartilhando no
 * comboio. Liga `config/comboio.ativo`.
 *
 *   node scripts/seed-finalizar-role-local.mjs            → monta o cenário
 *   node scripts/seed-finalizar-role-local.mjs --conferir → confere o estado
 *       depois do piloto tocar em "Finalizar" (lê o último cenário salvo)
 *
 * Front: `next-dev-motoclube` (localhost:3002); entrar com o e-mail do piloto
 * impresso no fim, senha em SENHA_TESTE.
 */
import {readFile, writeFile, mkdir} from "node:fs/promises";

const PROJETO = "demo-rolemoto";
const AUTH = "http://127.0.0.1:9109";
const FIRESTORE = "http://127.0.0.1:8181";
const API = `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;
const SENHA_TESTE = "teste-local-finalizar";
const PASTA = "evidencias-finalizar-role";
const ESTADO = `${PASTA}/.cenario.json`;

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

const firestorePatch = async (caminho, campos) => {
  const mask = Object.keys(campos).map((c) => `updateMask.fieldPaths=${c}`).join("&");
  const url = `${FIRESTORE}/v1/projects/${PROJETO}/databases/(default)/documents/${caminho}?${mask}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: {"Content-Type": "application/json", Authorization: "Bearer owner"},
    body: JSON.stringify({fields: campos}),
  });
  if (!res.ok) throw new Error(`PATCH ${caminho}: ${res.status} ${await res.text()}`);
};

const salvarChecagens = async (titulo, arquivo) => {
  const linhas = checagens.map((c) =>
    `| ${c.ok ? "✅" : "❌"} | ${c.id} | ${c.descricao} | ${c.esperado} | ${c.obtido} | ${c.erro} |`);
  await writeFile(`${PASTA}/${arquivo}`, [
    `# ${titulo}`,
    "",
    `Gerado em ${new Date().toISOString()} contra os emuladores isolados.`,
    "",
    "| | id | checagem | esperado | obtido | erro |",
    "|---|---|---|---|---|---|",
    ...linhas,
    "",
  ].join("\n"));
};

const ponto = (lat, lng, nome) => ({lat, lng, endereco: nome, nome});

const montar = async () => {
  const sufixo = Date.now().toString(36).slice(-4);
  const pessoas = {
    lider: {nome: "Lucas Líder", moto: "BMW R 1250 GS"},
    piloto: {nome: "Paula Piloto", moto: "Tracer 900"},
    outro: {nome: "Otávio Outro", moto: "XRE 300"},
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

  await firestorePatch(`users/${c.lider.uid}`, {verificadoLocalizacaoAoVivo: {booleanValue: true}});
  await firestorePatch("config/comboio", {ativo: {booleanValue: true}});

  const criado = await checar("F1", "Líder verificado cria rolê com localização ao vivo", 201,
    c.lider.token, "POST", "/roles", {
      titulo: "Serra da Graciosa ao vivo",
      descricao: "Encontro 15 min antes, tanque cheio.",
      fotoCapaUrl: "",
      ritmo: "moderada",
      dataHoraSaida: new Date(Date.now() + 20 * 60_000).toISOString(),
      localSaida: ponto(-25.4284, -49.2733, "Praça do Japão, Curitiba"),
      paradas: [],
      destinoFinal: ponto(-25.4744, -48.8341, "Morretes"),
      acesso: "aberto",
      localizacaoAoVivo: true,
    });
  const roleId = criado.json.id;
  if (!roleId) throw new Error("Rolê não criado");

  for (const chave of ["piloto", "outro"]) {
    await checar("F2", `${chave} entra no rolê aberto`, 201, c[chave].token, "POST", `/roles/${roleId}/participacao`);
    await checar("F3", `${chave} consente compartilhar a localização`, 200, c[chave].token, "PUT",
      `/roles/${roleId}/participacao/localizacao`, {ativo: true});
  }
  await checar("F4", "Líder inicia o rolê (20 min antes da saída)", 200, c.lider.token, "POST", `/roles/${roleId}/iniciar`);
  for (const chave of ["piloto", "outro"]) {
    await checar("F5", `${chave} liga o comboio`, 200, c[chave].token, "POST",
      `/roles/${roleId}/comboio/compartilhar`, {ativo: true});
  }
  const em = await checar("F6", "Piloto vê o rolê em andamento", 200, c.piloto.token, "GET", "/meus-roles/em-andamento");
  conferir("F6a", "Rolê ao vivo, compartilhando, 2 no comboio",
    em.json.role?.status === "ao_vivo" && em.json.role?.compartilhando === true && em.json.role?.nCompartilhando === 2,
    JSON.stringify({status: em.json.role?.status, compartilhando: em.json.role?.compartilhando, n: em.json.role?.nCompartilhando}));

  await mkdir(PASTA, {recursive: true});
  await writeFile(ESTADO, JSON.stringify({roleId, emails: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.email]))}, null, 2));
  await salvarChecagens("Finalizar meu rolê — montagem do cenário", "api-checagens-cenario.md");
  console.log(`\nRolê: ${roleId}\nPiloto: ${c.piloto.email}\nLíder: ${c.lider.email}`);
};

const conferirDepois = async () => {
  const {roleId, emails} = JSON.parse(await readFile(ESTADO, "utf8"));
  const piloto = await entrar(emails.piloto);
  const outro = await entrar(emails.outro);
  const lider = await entrar(emails.lider);

  const part = await checar("D1", "Participação do piloto", 200, piloto.token, "GET", `/roles/${roleId}/participacao`);
  conferir("D1a", "Consentimento de localização desligado", part.json.compartilharLocalizacao === false,
    `compartilharLocalizacao=${part.json.compartilharLocalizacao}`);
  conferir("D1b", "Continua participante aceito (não saiu da lista)", part.json.aceito === true);

  const doOutro = await checar("D2", "Em andamento visto pelo outro piloto", 200, outro.token, "GET", "/meus-roles/em-andamento");
  conferir("D2a", "Comboio caiu para 1 (só o outro piloto)", doOutro.json.role?.nCompartilhando === 1,
    `nCompartilhando=${doOutro.json.role?.nCompartilhando}`);

  const doPiloto = await checar("D3", "Em andamento visto pelo piloto", 200, piloto.token, "GET", "/meus-roles/em-andamento");
  conferir("D3a", "Piloto não está mais no comboio", doPiloto.json.role?.compartilhando === false);
  conferir("D3b", "Rolê segue ao vivo para os outros", doPiloto.json.role?.status === "ao_vivo");

  await checar("D4", "Líder encerra o rolê", 200, lider.token, "POST", `/roles/${roleId}/encerrar`);
  const fim = await checar("D5", "Em andamento do outro piloto após o encerramento", 200, outro.token, "GET", "/meus-roles/em-andamento");
  conferir("D5a", "Rolê saiu do em andamento (o app nativo detecta e fecha a gravação)", fim.json.role === null);
  const central = await checar("D6", "Central do rolê para o outro piloto", 200, outro.token, "GET", `/roles/${roleId}/ao-vivo`);
  conferir("D6a", "Status encerrado — é o que dispara o fim automático da gravação", central.json.status === "encerrado");

  await salvarChecagens("Finalizar meu rolê — depois do toque em Finalizar", "api-checagens-depois.md");
};

const principal = process.argv.includes("--conferir") ? conferirDepois : montar;
principal()
  .then(() => {
    const falhas = checagens.filter((c) => !c.ok).length;
    console.log(`\n${checagens.length - falhas}/${checagens.length} checagens ok`);
    process.exit(falhas ? 1 : 0);
  })
  .catch((erro) => {
    console.error(erro);
    process.exit(1);
  });
