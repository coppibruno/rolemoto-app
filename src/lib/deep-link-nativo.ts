import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { avisarPushRecebido } from "./eventos-mensagens";

// getLaunchUrl devolve a mesma URL a cada reload do WebView; sem isso vira loop.
const CHAVE_LAUNCH_TRATADA = "rolemoto.deepLink.launchTratada";
/**
 * Destino de um link ou push até a página dele abrir. Outra navegação da
 * abertura (ex.: proteção de rota) pode cancelar a ida; a próxima carga retoma.
 */
const CHAVE_DESTINO = "rolemoto.deepLink.destino";
const VALIDADE_DESTINO_MS = 30_000;
const MAX_TENTATIVAS = 3;
/** O link de abertura chega duas vezes (evento e getLaunchUrl): navega uma só. */
const JANELA_REPETIDO_MS = 1500;
const HOSTS_APP = new Set(["www.rolemoto.com.br", "rolemoto.com.br"]);

let iniciado = false;
let ultimaIda: { caminho: string; em: number } | null = null;

type Destino = { caminho: string; em: number; tentativas: number };

const lerDestino = (): Destino | null => {
  try {
    const bruto = sessionStorage.getItem(CHAVE_DESTINO);
    return bruto ? (JSON.parse(bruto) as Destino) : null;
  } catch {
    return null;
  }
};

const gravarDestino = (destino: Destino | null) => {
  try {
    if (destino) sessionStorage.setItem(CHAVE_DESTINO, JSON.stringify(destino));
    else sessionStorage.removeItem(CHAVE_DESTINO);
  } catch {
    // sem sessionStorage a navegação segue, só não é retomada
  }
};

/** SPEC 084 (E3) — o link mágico `/m/{id}` abre o anúncio dentro do app. */
export const rotaNoApp = (caminho: string): string => {
  const anuncio = /^\/m\/([^/?#]+)\/?([?#].*)?$/.exec(caminho);
  return anuncio ? `/marketplace/${anuncio[1]}${anuncio[2] ?? ""}` : caminho;
};

export const caminhoRelativo = (url: unknown): string => {
  if (typeof url !== "string" || !url.trim()) {
    return "/";
  }
  const trimmed = url.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return rotaNoApp(trimmed);
  }
  try {
    const parsed = new URL(trimmed, window.location.origin);
    const mesmoApp =
      parsed.origin === window.location.origin || HOSTS_APP.has(parsed.hostname);
    if (mesmoApp) {
      return rotaNoApp(`${parsed.pathname}${parsed.search}${parsed.hash}`);
    }
  } catch {
    // URL absoluta de outro origin — ignora
  }
  return "/";
};

const caminhoAtual = () =>
  `${window.location.pathname}${window.location.search}${window.location.hash}`;

export const navegarNoWebView = (url: unknown) => {
  if (typeof window === "undefined") {
    return;
  }
  const caminho = caminhoRelativo(url);
  if (caminho === caminhoAtual()) {
    // Mesma rota (ex.: conversa já aberta): não remonta a tela — avisa o refresh.
    avisarPushRecebido();
    return;
  }
  const agora = Date.now();
  if (ultimaIda?.caminho === caminho && agora - ultimaIda.em < JANELA_REPETIDO_MS) {
    return;
  }
  ultimaIda = { caminho, em: agora };
  gravarDestino({ caminho, em: agora, tentativas: 1 });
  window.location.assign(caminho);
};

/** Endereço em que o documento abriu; o router pode já ter trocado o atual. */
const caminhoDaCarga = () => {
  const [entrada] = performance.getEntriesByType("navigation");
  try {
    return new URL(entrada?.name ?? window.location.href).pathname;
  } catch {
    return window.location.pathname;
  }
};

/** Retoma o destino se a carga atual não é a dele. Devolve true se navegou. */
export const retomarDestino = (): boolean => {
  const destino = lerDestino();
  if (!destino) return false;
  const chegou = destino.caminho.split(/[?#]/)[0] === caminhoDaCarga();
  const vencido = Date.now() - destino.em > VALIDADE_DESTINO_MS;
  if (chegou || vencido || destino.tentativas >= MAX_TENTATIVAS) {
    gravarDestino(null);
    return false;
  }
  gravarDestino({ ...destino, tentativas: destino.tentativas + 1 });
  ultimaIda = { caminho: destino.caminho, em: Date.now() };
  window.location.assign(destino.caminho);
  return true;
};

const tratarLaunchUrl = async () => {
  try {
    const launch = await App.getLaunchUrl();
    if (!launch?.url) {
      return;
    }
    if (sessionStorage.getItem(CHAVE_LAUNCH_TRATADA) === launch.url) {
      return;
    }
    sessionStorage.setItem(CHAVE_LAUNCH_TRATADA, launch.url);
    const caminho = caminhoRelativo(launch.url);
    if (caminho !== "/") {
      navegarNoWebView(caminho);
    }
  } catch {
    // launch URL ausente não bloqueia a abertura do app
  }
};

/** App Links: link aberto com app morto (launch URL) ou já aberto (appUrlOpen). */
export const iniciarDeepLinksNativos = () => {
  if (iniciado || !Capacitor.isNativePlatform()) {
    return;
  }
  iniciado = true;
  void App.addListener("appUrlOpen", ({ url }) => {
    navegarNoWebView(url);
  });
  if (retomarDestino()) return;
  void tratarLaunchUrl();
};
