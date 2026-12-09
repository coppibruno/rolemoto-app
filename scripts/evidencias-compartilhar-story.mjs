#!/usr/bin/env node
/**
 * Evidências da SPEC 081 (compartilhar no story) — SÓ emulador isolado.
 * Pré-requisitos: stack em 5021/9119/9219/8191, Next em :3004 e o seed
 * `scripts/seed-compartilhar-story-local.mjs` já rodado (gera contas.json).
 */
import {chromium, devices} from "playwright";
import {readFile, mkdir} from "node:fs/promises";

const BASE = "http://localhost:3004";
const API = "http://127.0.0.1:5021/demo-rolemoto/us-central1/api";
const AUTH = "http://127.0.0.1:9119";
const PASTA = "evidencias-compartilhar-story";
const contas = JSON.parse(await readFile(`${PASTA}/contas.json`, "utf8"));
await mkdir(PASTA, {recursive: true});

const browser = await chromium.launch();
const nova = async (email) => {
  const ctx = await browser.newContext({
    ...devices["iPhone 15"], locale: "pt-BR", colorScheme: "dark", timezoneId: "America/Sao_Paulo",
    geolocation: {latitude: -25.4284, longitude: -49.2733}, permissions: ["geolocation"],
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const css = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
    });
  });
  await page.goto(`${BASE}/login`);
  await page.locator("#login-id").fill(email);
  await page.locator("#login-pass").fill(contas.senha);
  await page.getByRole("button", {name: /^Entrar$/}).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), {timeout: 30000});
  await page.waitForTimeout(2500);
  return {ctx, page};
};
const foto = (page, nome, opcoes = {}) => page.screenshot({path: `${PASTA}/${nome}.jpg`, type: "jpeg", quality: 82, ...opcoes});
const card = (page, texto) => page.locator("article").filter({hasText: texto}).first();
const abrirFolha = async (page, texto) => {
  const c = card(page, texto);
  await c.scrollIntoViewIfNeeded();
  await c.getByRole("button", {name: "Compartilhar"}).click();
  await page.getByRole("dialog", {name: "Compartilhar"}).waitFor();
  await page.waitForTimeout(400);
};
const token = async (email) => {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({email, password: contas.senha, returnSecureToken: true}),
  });
  return (await r.json()).idToken;
};

// ---------- Caio compartilha ----------
const caio = await nova(contas.caio);
const p = caio.page;
await p.goto(BASE);
await p.waitForSelector("article", {timeout: 30000});
await p.waitForTimeout(1500);

// 1) rolê aberto: folha → prévia → publicar
await abrirFolha(p, "Serra da Graciosa");
await foto(p, "01-folha-do-aviaozinho-role");
await p.getByRole("button", {name: "Compartilhar no meu story"}).click();
await p.waitForTimeout(600);
await foto(p, "02-previa-card-role");
await p.getByRole("button", {name: "Publicar"}).click();
await p.getByText("Adicionado ao seu story").waitFor();
await foto(p, "03-toast-adicionado-ao-story");
await p.waitForTimeout(2800);

// 2) mesma folha agora diz "Já está no seu story · Ver story"
await abrirFolha(p, "Serra da Graciosa");
await foto(p, "04-ja-esta-no-seu-story");
await p.getByRole("button", {name: /Já está no seu story/}).click();
await p.locator("[data-player-stories]").first().waitFor();
await p.waitForTimeout(1200);
await foto(p, "05-player-card-role-ver-role");
await p.getByRole("button", {name: "Ver rolê"}).click();
await p.waitForURL(/\/roles\//, {timeout: 20000});
await p.waitForTimeout(2500);
await foto(p, "06-ver-role-cai-na-pagina-do-role");

// 3) traçado
await p.goto(BASE);
await p.waitForSelector("article", {timeout: 30000});
await p.waitForTimeout(1500);
await abrirFolha(p, "gravou um rolê");
await foto(p, "07-folha-telemetria");
await p.getByRole("button", {name: "Compartilhar no meu story"}).click();
await p.waitForTimeout(1500);
await foto(p, "08-previa-card-telemetria");
await p.getByRole("button", {name: "Publicar"}).click();
await p.getByText("Adicionado ao seu story").waitFor();
await p.waitForTimeout(2800);

// 4) foto
await abrirFolha(p, "Serra cedo");
await p.getByRole("button", {name: "Compartilhar no meu story"}).click();
await p.waitForTimeout(800);
await foto(p, "09-previa-foto");
await p.getByRole("button", {name: "Publicar"}).click();
await p.getByText("Adicionado ao seu story").waitFor();
await p.waitForTimeout(2800);

// 5) rolê fechado (Caio não foi aceito: saída oculta) + evento (pela API)
await abrirFolha(p, "Rolê fechado da Ana");
await p.getByRole("button", {name: "Compartilhar no meu story"}).click();
await p.waitForTimeout(600);
await foto(p, "10-previa-role-fechado-saida-oculta");
await p.getByRole("button", {name: "Publicar"}).click();
await p.getByText("Adicionado ao seu story").waitFor();
await p.waitForTimeout(2800);
const tCaio = await token(contas.caio);
const ev = await fetch(`${API}/stories/compartilhar`, {
  method: "POST", headers: {"Content-Type": "application/json", Authorization: `Bearer ${tCaio}`},
  body: JSON.stringify({tipo: "evento", id: contas.ids.evento}),
});
console.log("evento via API:", ev.status);

// 6) Caio abre o próprio story e passa por todos os cards
await p.goto(`${BASE}/perfil?stories=1`);
await p.locator("[data-player-stories]").first().waitFor({timeout: 30000});
await p.waitForTimeout(1500);
const total = await p.locator("[data-player-stories]").first().locator("[class*=trilho]").count();
console.log("barras no player do Caio:", total);
for (let i = 0; i < total; i += 1) {
  await foto(p, `11-player-caio-story-${i + 1}-de-${total}`);
  const quadro = p.locator("[data-player-stories]").first();
  const caixa = await quadro.boundingBox();
  await p.mouse.click(caixa.x + caixa.width - 20, caixa.y + caixa.height / 2);
  await p.waitForTimeout(700);
}

// ---------- Ana: avisos e abertura do story ----------
const ana = await nova(contas.ana);
const a = ana.page;
await a.goto(`${BASE}/notificacoes`);
await a.waitForTimeout(3500);
await a.getByText("Agora não").click({timeout: 2000}).catch(() => undefined);
await a.waitForTimeout(400);
await foto(a, "12-notificacoes-da-ana-compartilhou-no-story");
await a.getByText(/compartilhou seu rolê no story/).first().click();
await a.locator("[data-player-stories]").first().waitFor({timeout: 30000});
await a.waitForTimeout(1500);
await foto(a, "13-aviso-abre-o-story-de-quem-compartilhou");

// ---------- Ana cancela o rolê fechado → story pulada ----------
const tAna = await token(contas.ana);
const del = await fetch(`${API}/roles/${contas.ids.roleFechado}`, {method: "DELETE", headers: {Authorization: `Bearer ${tAna}`}});
console.log("DELETE role fechado:", del.status);
await p.goto(`${BASE}/perfil?stories=1`);
await p.locator("[data-player-stories]").first().waitFor({timeout: 30000});
await p.waitForTimeout(1500);
const depois = await p.locator("[data-player-stories]").first().locator("[class*=trilho]").count();
console.log("barras depois de cancelar:", depois);
await foto(p, `14-depois-de-cancelar-o-role-pulado-${depois}-stories`);

await browser.close();
