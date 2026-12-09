#!/usr/bin/env node
/**
 * Seed + evidências da SPEC 080 (organizador) — SÓ para emuladores isolados
 * (projeto demo-rolemoto). Nunca toca produção.
 *
 *   node scripts/seed-organizador-local.mjs seed    # zera e cria contas e clubes (como em produção)
 *   node scripts/migrar-organizadores.mjs --aplicar # a migração real, no emulador
 *   node scripts/seed-organizador-local.mjs telas   # capturas em evidencias-organizador/
 *   node scripts/seed-organizador-local.mjs api     # checagens → evidencias-organizador/api-checagens.md
 *
 * Portas padrão: functions 5031, firestore 8281, auth 9139, storage 9239, front 3004.
 * Rodar com FIRESTORE_EMULATOR_HOST=127.0.0.1:8281 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9139.
 */
import {createRequire} from "node:module";
import {mkdir, writeFile} from "node:fs/promises";

const require = createRequire(new URL("../functions/package.json", import.meta.url));
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8281";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9139";
const {initializeApp} = require("firebase-admin/app");
const {getFirestore, FieldValue} = require("firebase-admin/firestore");
const {getAuth} = require("firebase-admin/auth");

const PROJETO = "demo-rolemoto";
initializeApp({projectId: PROJETO});
const db = getFirestore();
const auth = getAuth();
const AUTH = "http://127.0.0.1:9139";
const API = `http://127.0.0.1:5031/${PROJETO}/us-central1/api`;
const FRONT = process.env.FRONT ?? "http://localhost:3004";
const SENHA = "teste-local-080";
const PASTA = "evidencias-organizador";

// Mesmos uids de produção, para a migração real achar as contas.
const NELSINHO = "ArA1Dqw5WQVBjQrvyIv1zgDxAWC3";
const ALISSON = "dHRvIVPMFoYW37sZtaPPoQljxMr1";
const KEVIN = "HsTdv4SPhjUmszPRcRCcMNKCa4E3";

const contas = {
  admin: {uid: "admin-080", email: "admin@org.local", nome: "Admin Teste", admin: true, moto: "Tiger 900"},
  nelsinho: {uid: NELSINHO, email: "nelsinho@org.local", nome: "Nelsinho Amaral", admin: true, moto: "ZX10R", aoVivo: true},
  alisson: {uid: ALISSON, email: "alisson@org.local", nome: "Alisson Binski", admin: false, moto: "CBR 650"},
  kevin: {uid: KEVIN, email: "kevin@org.local", nome: "Kevin Kistner", admin: true, moto: "CBR 650R"},
  carla: {uid: "carla-080", email: "carla@org.local", nome: "Carla Piloto", admin: false, moto: "MT-07"},
  dani: {uid: "dani-080", email: "dani@org.local", nome: "Dani Piloto", admin: false, moto: "XRE 300"},
  tati: {uid: "tati-080", email: "tati@org.local", nome: "Tati Moto Clube", admin: false, moto: "Africa Twin"},
};

const json = async (res) => {
  const t = await res.text();
  try {
    return t ? JSON.parse(t) : {};
  } catch {
    return {texto: t};
  }
};

const token = async (email) => {
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({email, password: SENHA, returnSecureToken: true}),
  });
  const d = await json(res);
  if (!d.idToken) throw new Error(`login ${email}: ${JSON.stringify(d)}`);
  return d.idToken;
};

const api = async (tk, metodo, caminho, body) => {
  const res = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: {"Content-Type": "application/json", Authorization: `Bearer ${tk}`},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {status: res.status, json: await json(res)};
};

const user = async (uid) => (await db.collection("users").doc(uid).get()).data();

const zerar = async () => {
  await fetch(`http://127.0.0.1:8281/emulator/v1/projects/${PROJETO}/databases/(default)/documents`, {method: "DELETE"});
  await fetch(`http://127.0.0.1:9139/emulator/v1/projects/${PROJETO}/accounts`, {method: "DELETE"});
};

const seed = async () => {
  await zerar();
  for (const c of Object.values(contas)) {
    await auth.createUser({uid: c.uid, email: c.email, password: SENHA, displayName: c.nome});
    await db.collection("users").doc(c.uid).set({
      nome: c.nome, apelido: "", moto: c.moto, tipoMoto: null, pilotagem: "moderada", fotoUrl: "",
      cidade: "Blumenau", garupaFrequente: false, tipoConta: "piloto", admin: c.admin,
      verificadoLocalizacaoAoVivo: c.aoVivo === true,
      locaisVisitadosUnicos: 0, locaisVisitadosIds: [], selos: [], seguindo: 0, seguidores: 0,
      nomeBusca: c.nome.toLowerCase(), primeiroNomeBusca: c.nome.split(" ")[0].toLowerCase(),
      ultimoNomeBusca: c.nome.split(" ").at(-1).toLowerCase(), apelidoBusca: "",
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  const clubes = [
    {id: "riders-080", nome: "RidersBnu", sigla: "RIDERS", liderId: NELSINHO, instagram: "ridersblumenau"},
    {id: "rrc-080", nome: "Redline Riders Club", sigla: "RRC", liderId: KEVIN, instagram: null},
  ];
  for (const c of clubes) {
    await db.collection("motoclubes").doc(c.id).set({
      ...c, slug: c.id, status: "ativo", cidade: "Blumenau", uf: "SC", sedeLat: -26.92, sedeLng: -49.07,
      brasaoUrl: null, capaUrl: null, descricao: "", anoFundacao: 2024, semLider: false,
      totalMembros: 1, totalRolesRealizados: 0, kmJuntos: 0, nomeBusca: c.nome.toLowerCase(),
      siglaBusca: c.sigla.toLowerCase(), criadoPor: "admin-080", arquivadoEm: null,
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    });
  }
  console.log("seed ok");
};

/* ------------------------------ telas ------------------------------ */

const telas = async () => {
  const {chromium, devices} = require("@playwright/test");
  await mkdir(PASTA, {recursive: true});
  await auth.createUser({uid: "marcos-080", email: "marcos@org.local", password: SENHA, displayName: "Marcos Eventos"})
    .catch(() => undefined);
  const browser = await chromium.launch();
  const ctx = async () => browser.newContext({
    ...devices["iPhone 13"], locale: "pt-BR", geolocation: {latitude: -26.92, longitude: -49.07},
    permissions: ["geolocation"],
  });
  let n = 0;
  const foto = async (pagina, nome) => {
    // Aviso "Adicionar à tela inicial" do PWA cobre a tela; fora do escopo da evidência.
    await pagina.getByText("Agora não", {exact: true}).click({timeout: 600}).catch(() => undefined);
    await pagina.waitForTimeout(300);
    n += 1;
    const arq = `${PASTA}/${String(n).padStart(2, "0")}-${nome}.jpg`;
    await pagina.screenshot({path: arq, type: "jpeg", quality: 82});
    console.log("📸", arq);
  };
  const entrar = async (email) => {
    const c = await ctx();
    const p = await c.newPage();
    await p.goto(`${FRONT}/login`, {waitUntil: "domcontentloaded"});
    await p.getByPlaceholder("ex: ghost_rider ou piloto@rolemoto.com").fill(email);
    await p.getByPlaceholder("Digite sua senha").fill(SENHA);
    await p.keyboard.press("Enter");
    await p.waitForURL((u) => !u.pathname.startsWith("/login"), {timeout: 60_000});
    return {c, p};
  };
  const ir = async (p, caminho, espera) => {
    await p.goto(`${FRONT}${caminho}`, {waitUntil: "domcontentloaded"});
    await p.getByText(espera).first().waitFor({timeout: 60_000});
    await p.waitForTimeout(600);
  };
  const SEL_MENU = {name: "Incluir"};

  // 1) Cadastro do organizador.
  {
    const {p} = await entrar("marcos@org.local");
    await p.getByText("Sou organizador").first().waitFor({timeout: 60_000});
    await foto(p, "cadastro-tres-opcoes");
    await p.getByText("Sou organizador").first().click();
    await p.getByPlaceholder("Ex: Binski Detail").fill("Expo Moto Sul");
    await p.getByPlaceholder("@suamarca").fill("@expomotosul");
    await p.getByPlaceholder("Ex: Binski Detail").scrollIntoViewIfNeeded();
    await foto(p, "cadastro-organizador-preenchido");
    await p.getByRole("button", {name: "Criar conta de organizador"}).click();
    await p.getByText("Falta só a aprovação").waitFor({timeout: 30_000});
    await foto(p, "cadastro-passo-direct");
    const href = await p.getByRole("link", {name: /Enviar mensagem para @rolemotobr/}).getAttribute("href");
    console.log("link do Direct:", href);
    await p.getByRole("button", {name: "Entrar no app"}).click();
    await p.getByText("Aguardando aprovação").first().waitFor({timeout: 30_000});
    await p.waitForTimeout(1200);
    await foto(p, "inicio-aguardando-aprovacao");
    await p.getByRole("button", SEL_MENU).click();
    await p.getByRole("menuitem").first().waitFor();
    await foto(p, "menu-mais-pendente-so-role-e-gravar");
    await p.keyboard.press("Escape");
    await ir(p, "/perfil", "Organizador");
    await foto(p, "perfil-pendente");
    await p.context().close();
  }

  // 2) Admin: lista, aprova, vê aprovados.
  {
    const {p} = await entrar("admin@org.local");
    await ir(p, "/perfil", "Organizadores — aprovação");
    await p.getByText(/Organizadores — aprovação/).scrollIntoViewIfNeeded();
    await foto(p, "admin-perfil-link-organizadores");
    await ir(p, "/admin/organizadores", "Marcos Eventos");
    await foto(p, "admin-pendentes");
    const card = p.locator("article", {hasText: "Marcos Eventos"});
    await card.getByLabel("Criar serviço").check();
    await card.getByLabel("Criar evento").check();
    await foto(p, "admin-aprovando-com-permissoes");
    await card.getByRole("button", {name: "Aprovar"}).click();
    await p.getByText("Marcos Eventos").waitFor({state: "detached", timeout: 15_000});
    await p.getByRole("tab", {name: /Aprovados/}).click();
    await p.getByText("Nelsinho Amaral").waitFor({timeout: 15_000});
    await p.waitForTimeout(500);
    await foto(p, "admin-aprovados-com-migrados");
    await p.context().close();
  }

  // 3) Organizador aprovado.
  {
    const {p} = await entrar("marcos@org.local");
    await ir(p, "/perfil", "Organizador · Expo Moto Sul");
    await foto(p, "perfil-aprovado-com-tag");
    await p.getByRole("button", SEL_MENU).click();
    await p.getByRole("menuitem").nth(3).waitFor();
    await foto(p, "menu-mais-aprovado-evento-e-servico");
    await p.keyboard.press("Escape");
    await ir(p, "/criar-servico", "Cadastrar Serviço");
    await foto(p, "criar-servico-liberado");
    await ir(p, "/criar-local", "Início").catch(() => undefined);
    await p.waitForURL(`${FRONT}/`, {timeout: 15_000}).catch(() => undefined);
    console.log("criar-local sem permissão →", new URL(p.url()).pathname);
    await p.context().close();
  }

  // 4) Nelsinho migrado e Alisson migrado.
  {
    const {p} = await entrar("nelsinho@org.local");
    await ir(p, "/perfil", "Organizador · RidersBnu");
    await foto(p, "nelsinho-migrado-tag-e-sem-admin");
    await p.getByRole("button", SEL_MENU).click();
    await p.getByRole("menuitem").nth(2).waitFor();
    await foto(p, "nelsinho-menu-mais");
    await p.keyboard.press("Escape");
    await ir(p, "/admin/organizadores", "Início").catch(() => undefined);
    console.log("Nelsinho em /admin/organizadores →", new URL(p.url()).pathname);
    await p.context().close();
  }
  {
    const {p} = await entrar("alisson@org.local");
    await ir(p, "/perfil", "Organizador · binskidetail");
    await foto(p, "alisson-migrado-tag");
    await p.getByRole("button", SEL_MENU).click();
    await p.getByRole("menuitem").nth(2).waitFor();
    await foto(p, "alisson-menu-mais-so-servico");
    await p.context().close();
  }

  // 5) Admin recusa com motivo → organizador vê.
  {
    const {p} = await entrar("admin@org.local");
    await ir(p, "/admin/organizadores", "Organizadores");
    await p.getByRole("tab", {name: /Aprovados/}).click();
    const card = p.locator("article", {hasText: "Marcos Eventos"});
    await card.waitFor();
    await card.getByRole("button", {name: "Revogar"}).click();
    await card.locator("textarea").fill("Manda o CNPJ no Direct para a gente liberar.");
    await foto(p, "admin-revogando-com-motivo");
    await card.getByRole("button", {name: "Confirmar revogação"}).click();
    await p.getByText("Marcos Eventos").waitFor({state: "detached", timeout: 15_000});
    await p.context().close();
  }
  {
    const {p} = await entrar("marcos@org.local");
    await ir(p, "/perfil", "Pedido de organizador não aprovado");
    await foto(p, "organizador-recusado-com-motivo");
    await p.getByRole("link", {name: "Pedir de novo"}).click();
    await p.getByText("Pedir de novo").first().waitFor();
    await foto(p, "organizador-pedir-de-novo");
    await p.context().close();
  }
  // 6) Criar motoclube: admin libera, organizadora cadastra e vira líder.
  {
    const tkAdmin = await token("admin@org.local");
    await api(await token("tati@org.local"), "POST", "/perfil/organizador", {empresa: "Tati Moto Clube", instagram: ""});
    await api(tkAdmin, "PUT", "/admin/organizadores/tati-080", {
      status: "aprovado", permissoes: ["criarMotoclube"], empresa: "Tati Moto Clube", instagram: null, aoVivo: false,
    });
    const {p: pa} = await entrar("admin@org.local");
    await ir(pa, "/admin/organizadores", "Organizadores");
    await pa.getByRole("tab", {name: /Aprovados/}).click();
    const cartao = pa.locator("article", {hasText: "Tati Moto Clube"}).first();
    await cartao.waitFor();
    await cartao.scrollIntoViewIfNeeded();
    await foto(pa, "admin-quinta-permissao-criar-motoclube");
    await pa.context().close();

    const {p} = await entrar("tati@org.local");
    await ir(p, "/perfil", "Organizador · Tati Moto Clube");
    await p.getByRole("button", SEL_MENU).click();
    await p.getByRole("menuitem").nth(2).waitFor();
    await foto(p, "tati-menu-mais-com-motoclube");
    await p.keyboard.press("Escape");
    await ir(p, "/motoclubes/novo", "Novo motoclube");
    await foto(p, "motoclube-novo-sem-campo-lider");
    await p.getByPlaceholder("Ex.: Abutres Moto Clube").fill("Tati Moto Clube");
    await p.getByPlaceholder("AMC").fill("TMC");
    await p.getByPlaceholder("Curitiba").fill("Curitiba");
    await p.locator('input[type="file"]').first().setInputFiles("public/logo-rolemoto.jpeg");
    await p.waitForTimeout(2500);
    await foto(p, "motoclube-novo-preenchido");
    await p.getByRole("button", {name: "Cadastrar clube"}).click();
    await p.waitForURL(/\/motoclubes\/tmc/, {timeout: 30_000});
    await p.waitForTimeout(2000);
    await foto(p, "motoclube-criado-pagina-do-clube");
    await p.context().close();
  }
  await browser.close();
};

/* ------------------------------ api ------------------------------ */

const resultados = [];
const checar = (id, desc, ok, detalhe = "") => {
  resultados.push({id, desc, ok, detalhe});
  console.log(`${ok ? "✅" : "❌"} ${id} ${desc}${ok ? "" : ` — ${detalhe}`}`);
};
const status = (id, desc, r, esperado) =>
  checar(id, desc, r.status === esperado, `esperado ${esperado}, veio ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);

const daquiDias = (dias, hora) => {
  const d = new Date(Date.now() + dias * 86_400_000);
  d.setUTCHours(hora + 3, 0, 0, 0);
  return d.toISOString();
};
const EVENTO = {
  tipo: "moto_point", atracoes: ["musica_ao_vivo"], fotoCapaUrl: "http://127.0.0.1:9239/capa.jpg", informacoes: "",
  local: {lat: -26.9194, lng: -49.0661, endereco: "Vila Germânica, Blumenau - SC", nome: "Vila Germânica"},
  acesso: "gratis", linkIngresso: null, dataHoraAbertura: daquiDias(5, 10), dataHoraEncerramento: daquiDias(5, 18),
};
const PONTO = (tipo, categoria, nome) => ({
  nome, endereco: "Rua XV de Novembro, Blumenau - SC", lat: -26.92, lng: -49.07,
  categoria, facilidades: [], aberto24h: true, horarios: [], tipo,
});

const checarApi = async () => {
  const n = await user(NELSINHO);
  checar("M1", "Migração: Nelsinho deixou de ser admin", n.admin === false);
  checar("M2", "Migração: Nelsinho aprovado com criarServico + criarEvento",
    n.organizador?.status === "aprovado" &&
      JSON.stringify(n.organizador.permissoes) === JSON.stringify(["criarServico", "criarEvento"]), JSON.stringify(n.organizador));
  checar("M3", "Migração: Nelsinho mantém localização ao vivo", n.verificadoLocalizacaoAoVivo === true);
  checar("M4", "Migração: empresa RidersBnu e @ridersblumenau",
    n.organizador?.empresa === "RidersBnu" && n.organizador?.instagram === "ridersblumenau");
  const a = await user(ALISSON);
  checar("M5", "Migração: Alisson aprovado só com criarServico, binskidetail",
    a.organizador?.status === "aprovado" && JSON.stringify(a.organizador.permissoes) === "[\"criarServico\"]" &&
      a.organizador.empresa === "binskidetail" && a.organizador.instagram === "binskidetail", JSON.stringify(a.organizador));
  const k = await user(KEVIN);
  checar("M6", "Migração: Kevin (admin e líder) fica de fora", !k.organizador && k.admin === true);

  const tk = {};
  for (const [chave, c] of Object.entries(contas)) tk[chave] = await token(c.email);
  await auth.createUser({uid: "novo-080", email: "novo@org.local", password: SENHA}).catch(() => undefined);
  await db.collection("users").doc("novo-080").delete();
  tk.novo = await token("novo@org.local");

  status("C1", "Cadastro de organizador sem empresa → 400",
    await api(tk.novo, "POST", "/perfil", {nome: "Organiza Eventos", pilotagem: "tranquila", tipoConta: "organizador", moto: ""}), 400);
  const criado = await api(tk.novo, "POST", "/perfil", {
    nome: "Organiza Eventos", moto: "", pilotagem: "tranquila", fotoUrl: "", tipoConta: "organizador",
    empresa: "Expo Moto Sul", instagram: "https://www.instagram.com/expomotosul/",
  });
  status("C2", "Cadastro de organizador sem moto → 201", criado, 201);
  checar("C3", "Nasce pendente, sem moto, Instagram normalizado (link vira expomotosul)",
    criado.json.organizador?.status === "pendente" && criado.json.moto === "" &&
      criado.json.tipoConta === "organizador" && criado.json.organizador?.instagram === "expomotosul",
    JSON.stringify(criado.json.organizador));
  const inbox = await db.collection("usersnotificacao").where("usuarioId", "==", "admin-080").get();
  checar("C4", "Admin recebe o aviso do pedido (inbox)", inbox.docs.some((d) => d.data().tipo === "organizador"));
  status("C5", "Pendente não cria serviço → 403",
    await api(tk.novo, "POST", "/servicos", PONTO("servico", "oficina_mecanica", "Oficina X")), 403);
  status("C6", "Pendente não cria evento → 403", await api(tk.novo, "POST", "/eventos", {...EVENTO, titulo: "Expo"}), 403);
  status("C7", "Pedir de novo enquanto pendente → 201 (atualiza, sem duplicar)",
    await api(tk.novo, "POST", "/perfil/organizador", {empresa: "Expo Moto Sul", instagram: "@expomotosul"}), 201);

  status("A1", "Nelsinho (não é mais admin) não abre a tela de admin → 403",
    await api(tk.nelsinho, "GET", "/admin/organizadores?status=pendente"), 403);
  const lista = await api(tk.admin, "GET", "/admin/organizadores?status=pendente");
  checar("A2", "Admin vê o pedido em Pendentes", lista.status === 200 && lista.json.itens.some((i) => i.uid === "novo-080"));
  checar("A3", "Contagem de pendentes = 1", (await api(tk.admin, "GET", "/admin/organizadores/contagem")).json.pendentes === 1);
  const aprovados = await api(tk.admin, "GET", "/admin/organizadores?status=aprovado");
  checar("A4", "Aprovados lista Nelsinho e Alisson", [NELSINHO, ALISSON].every((u) => aprovados.json.itens?.some((i) => i.uid === u)));
  status("A5", "Admin aprova com criarLocal + criarEvento + ao vivo",
    await api(tk.admin, "PUT", "/admin/organizadores/novo-080", {
      status: "aprovado", permissoes: ["criarEvento", "criarLocal"], empresa: "Expo Moto Sul", instagram: "expomotosul", aoVivo: true,
    }), 200);
  const novo = await user("novo-080");
  checar("A6", "Permissões gravadas e localização ao vivo ligada",
    JSON.stringify(novo.organizador?.permissoes) === "[\"criarLocal\",\"criarEvento\"]" &&
      novo.verificadoLocalizacaoAoVivo === true && novo.organizador.decididoPor === "admin-080");
  const inboxNovo = await db.collection("usersnotificacao").where("usuarioId", "==", "novo-080").get();
  checar("A7", "Organizador recebe o aviso de aprovação", inboxNovo.docs.some((d) => d.data().tipo === "organizador"));

  const ev = await api(tk.novo, "POST", "/eventos", {...EVENTO, titulo: "Expo Moto Sul 2027"});
  status("U1", "Organizador cria evento sem clube → 201", ev, 201);
  checar("U2", "Evento sai sem motoclube", ev.json.motoclubeId === null);
  status("U3", "Organizador não cria evento de clube alheio → 403",
    await api(tk.novo, "POST", "/eventos", {...EVENTO, titulo: "Evento do clube alheio", motoclubeId: "riders-080"}), 403);
  checar("U4", "Detalhe do evento: possoGerenciar = true para quem criou",
    (await api(tk.novo, "GET", `/eventos/${ev.json.id}`)).json.possoGerenciar === true);
  checar("U5", "Detalhe do evento: possoGerenciar = false para outro piloto",
    (await api(tk.carla, "GET", `/eventos/${ev.json.id}`)).json.possoGerenciar === false);
  status("U6", "Sem criarServico, não cria serviço → 403",
    await api(tk.novo, "POST", "/servicos", PONTO("servico", "oficina_mecanica", "Oficina X")), 403);
  const local = await api(tk.novo, "POST", "/locais", PONTO("local", "bar_moto_point", "Bar da Expo"));
  status("U7", "Com criarLocal, cria local → 201", local, 201);
  status("U8", "Outro organizador não apaga o local → 403", await api(tk.alisson, "DELETE", `/locais/${local.json.id}`), 403);
  status("U9", "Quem criou apaga o próprio local → 204", await api(tk.novo, "DELETE", `/locais/${local.json.id}`), 204);

  const sv = await api(tk.alisson, "POST", "/servicos", PONTO("servico", "lava_rapido", "Binski Detail"));
  status("S1", "Alisson cria serviço → 201", sv, 201);
  checar("S2", "Alisson vira dono do balcão", (await db.collection("locais").doc(sv.json.id ?? "x").get()).data()?.donoId === ALISSON);
  checar("S3", "Serviço aparece em 'Meus pontos'",
    (await api(tk.alisson, "GET", "/perfil")).json.locaisComoDono?.some((l) => l.id === sv.json.id));
  status("S4", "Alisson edita o próprio serviço → 200",
    await api(tk.alisson, "PUT", `/servicos/${sv.json.id}`, PONTO("servico", "lava_rapido", "Binski Detail Estética")), 200);
  status("S5", "Nelsinho não edita serviço do Alisson → 403",
    await api(tk.nelsinho, "PUT", `/servicos/${sv.json.id}`, PONTO("servico", "lava_rapido", "x")), 403);
  status("S6", "Piloto comum não cria serviço → 403",
    await api(tk.carla, "POST", "/servicos", PONTO("servico", "lava_rapido", "x")), 403);
  status("S7", "Nelsinho (líder do RidersBnu) cria evento → 201",
    await api(tk.nelsinho, "POST", "/eventos", {...EVENTO, titulo: "Rolê RidersBnu"}), 201);

  status("R1", "Admin tira todas as permissões do Alisson",
    await api(tk.admin, "PUT", `/admin/organizadores/${ALISSON}`, {
      status: "aprovado", permissoes: [], empresa: "binskidetail", instagram: "binskidetail", aoVivo: false,
    }), 200);
  status("R2", "Sem a permissão, Alisson não edita mais o serviço → 403",
    await api(tk.alisson, "PUT", `/servicos/${sv.json.id}`, PONTO("servico", "lava_rapido", "x")), 403);
  checar("R3", "O serviço continua no ar", (await db.collection("locais").doc(sv.json.id).get()).exists);
  status("R4", "Admin recusa com motivo",
    await api(tk.admin, "PUT", "/admin/organizadores/novo-080", {
      status: "recusado", permissoes: ["criarEvento"], empresa: "Expo Moto Sul", instagram: null,
      motivo: "Manda o CNPJ no Direct", aoVivo: true,
    }), 200);
  const rec = await user("novo-080");
  checar("R5", "Recusado: sem permissões, motivo salvo e ao vivo desligado",
    rec.organizador.permissoes.length === 0 && rec.organizador.motivo === "Manda o CNPJ no Direct" &&
      rec.verificadoLocalizacaoAoVivo === false);
  status("R6", "Recusado pede de novo → 201",
    await api(tk.novo, "POST", "/perfil/organizador", {empresa: "Expo Moto Sul", instagram: ""}), 201);
  checar("R7", "Voltou para pendente", (await user("novo-080")).organizador.status === "pendente");

  const clube = await api(tk.admin, "POST", "/admin/motoclubes", {
    nome: "Clube da Carla", sigla: "CDC", brasaoUrl: "http://127.0.0.1:9239/x.jpg", cidade: "Blumenau", uf: "SC",
    sedeLat: -26.9194, sedeLng: -49.0661, liderId: "carla-080",
  });
  status("L1", "Admin cria clube com a Carla de líder", clube, 201);
  const carla = await user("carla-080");
  checar("L2", "Carla vira organizadora com criarEvento (origem: liderança)",
    carla.organizador?.status === "aprovado" && carla.organizador.permissoes.includes("criarEvento") &&
      carla.organizador.origemLider === true && carla.organizador.empresa === "Clube da Carla", JSON.stringify(carla.organizador));
  if (clube.json.id) {
    status("L3", "Admin troca o líder para a Dani",
      await api(tk.admin, "PATCH", `/admin/motoclubes/${clube.json.id}`, {liderId: "dani-080"}), 200);
    checar("L4", "Carla perde o papel que veio da liderança", !(await user("carla-080")).organizador);
    checar("L5", "Dani ganha criarEvento", (await user("dani-080")).organizador?.permissoes?.includes("criarEvento") === true);
  }

  // Criar motoclube (permissão criarMotoclube).
  const CLUBE = (nome, sigla, extra = {}) => ({
    nome, sigla, brasaoUrl: "http://127.0.0.1:9239/brasao.jpg", cidade: "Curitiba", uf: "PR", descricao: "", ...extra,
  });
  status("K1", "Piloto sem a permissão não cria motoclube → 403",
    await api(tk.tati, "POST", "/motoclubes", CLUBE("Clube da Tati", "TATI")), 403);
  await api(tk.tati, "POST", "/perfil/organizador", {empresa: "Tati Moto Clube", instagram: ""});
  status("K2", "Admin libera criarMotoclube para a Tati",
    await api(tk.admin, "PUT", "/admin/organizadores/tati-080", {
      status: "aprovado", permissoes: ["criarMotoclube"], empresa: "Tati Moto Clube", instagram: null, aoVivo: false,
    }), 200);
  const novoClube = await api(tk.tati, "POST", "/motoclubes", CLUBE("Tati Moto Clube", "TMC", {liderId: "carla-080"}));
  status("K3", "Com a permissão, a Tati cria o motoclube → 201", novoClube, 201);
  const docClube = (await db.collection("motoclubes").doc(novoClube.json.id ?? "x").get()).data();
  checar("K4", "A líder é quem criou (liderId do corpo é ignorado)",
    docClube?.liderId === "tati-080" && docClube?.criadoPor === "tati-080", JSON.stringify(docClube?.liderId));
  const tati = await user("tati-080");
  checar("K5", "Tati vira membro-líder e ganha criarEvento (liderança), sem perder criarMotoclube",
    tati.motoclube?.papel === "lider" && tati.organizador?.permissoes?.includes("criarEvento") &&
      tati.organizador.permissoes.includes("criarMotoclube"), JSON.stringify(tati.organizador));
  const inboxClube = await db.collection("usersnotificacao").where("usuarioId", "==", "admin-080").get();
  checar("K6", "Admin recebe o aviso do clube novo",
    inboxClube.docs.some((d) => d.data().tipo === "organizador" && /Novo motoclube/.test(d.data().titulo ?? d.data().title ?? "")));
  status("K7", "Segundo clube da mesma pessoa → 409 (um clube por pessoa)",
    await api(tk.tati, "POST", "/motoclubes", CLUBE("Outro Clube", "OUT")), 409);
  status("K8", "Página pública do clube abre → 200", await api(tk.carla, "GET", `/motoclubes/${novoClube.json.slug}`), 200);
  status("K9", "Admin tira criarMotoclube e criarEvento da Tati",
    await api(tk.admin, "PUT", "/admin/organizadores/tati-080", {
      status: "aprovado", permissoes: [], empresa: "Tati Moto Clube", instagram: null, aoVivo: false,
    }), 200);
  const aposRevogar = (await db.collection("motoclubes").doc(novoClube.json.id).get()).data();
  checar("K10", "Revogado: o clube continua no ar e ela continua líder",
    aposRevogar?.status === "ativo" && aposRevogar?.liderId === "tati-080" &&
      (await user("tati-080")).motoclube?.papel === "lider");
  status("K11", "Revogado: não cria outro clube → 403",
    await api(tk.tati, "POST", "/motoclubes", CLUBE("Clube Novo", "NEW")), 403);

  const falhas = resultados.filter((r) => !r.ok);
  await mkdir(PASTA, {recursive: true});
  const linhas = resultados.map((r) => `| ${r.id} | ${r.desc} | ${r.ok ? "✅" : `❌ ${r.detalhe}`} |`);
  await writeFile(`${PASTA}/api-checagens.md`, [
    "# SPEC 080 — checagens da API (emulador isolado)", "",
    `Gerado por \`scripts/seed-organizador-local.mjs api\` em ${new Date().toISOString()}.`,
    `**${resultados.length - falhas.length} de ${resultados.length} passaram.**`, "",
    "| ID | Checagem | Resultado |", "|----|----------|-----------|", ...linhas, "",
  ].join("\n"));
  console.log(`\n${resultados.length - falhas.length}/${resultados.length} ok`);
  process.exit(falhas.length ? 1 : 0);
};

const fase = process.argv[2];
if (fase === "seed") await seed();
else if (fase === "telas") await telas();
else if (fase === "api") await checarApi();
else console.error("uso: seed | telas | api");
