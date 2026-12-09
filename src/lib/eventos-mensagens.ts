const PUSH_RECEBIDO = "rolemoto:push-recebido";
const NAO_LIDAS_MUDARAM = "rolemoto:nao-lidas-mudaram";

/** Mensagem do service worker ao focar/abrir URL de notificação. */
export const MSG_PUSH_CLICADO = "rolemoto:push-clicado";

const ouvir = (nome: string, fn: () => void): (() => void) => {
  window.addEventListener(nome, fn);
  return () => window.removeEventListener(nome, fn);
};

/** Push com o app aberto: conversa e contador buscam de novo. */
export const avisarPushRecebido = (): void => {
  window.dispatchEvent(new Event(PUSH_RECEBIDO));
};

/** Liga o postMessage do SW (clique na notificação web) ao mesmo refresh. */
export const ouvirPushClicadoDoSw = (): (() => void) => {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return () => undefined;
  }
  const aoMensagem = (evento: MessageEvent) => {
    const data = evento.data as { type?: string } | null;
    if (data?.type === MSG_PUSH_CLICADO) {
      avisarPushRecebido();
    }
  };
  navigator.serviceWorker.addEventListener("message", aoMensagem);
  return () => navigator.serviceWorker.removeEventListener("message", aoMensagem);
};

export const ouvirPushRecebido = (fn: () => void): (() => void) => ouvir(PUSH_RECEBIDO, fn);

/** Uma conversa foi aberta (lida) ou uma mensagem saiu: o contador busca de novo. */
export const avisarNaoLidasMudaram = (): void => {
  window.dispatchEvent(new Event(NAO_LIDAS_MUDARAM));
};

export const ouvirNaoLidasMudaram = (fn: () => void): (() => void) =>
  ouvir(NAO_LIDAS_MUDARAM, fn);

const ROLE_COMECOU = "rolemoto:role-comecou";
/** Mesmo valor enviado pelo backend (`functions/src/lib/notificacoes.ts`). */
export const TIPO_SINAL_LOCALIZACAO = "role_ao_vivo_localizacao";

/**
 * Push silencioso de início do rolê (tela apagada): o estado "em andamento"
 * busca de novo na hora e a regra de início automático liga a localização.
 */
export const avisarRoleComecou = (): void => {
  window.dispatchEvent(new Event(ROLE_COMECOU));
};

export const ouvirRoleComecou = (fn: () => void): (() => void) => ouvir(ROLE_COMECOU, fn);
