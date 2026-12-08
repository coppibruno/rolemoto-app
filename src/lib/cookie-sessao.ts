/**
 * Marca no navegador que há um piloto logado, para o servidor decidir o que a
 * raiz `/` mostra: o app (com sessão) ou a landing pública (sem sessão, como o
 * Google). Não é credencial: só um aviso; quem protege o app continua sendo
 * o `GuardaApp`, que manda para o login se a sessão não existir de fato.
 */
export const COOKIE_SESSAO = "rm_sessao";

const UM_ANO_S = 60 * 60 * 24 * 365;

export const marcarCookieSessao = () => {
  if (typeof document === "undefined") return;
  document.cookie = `${COOKIE_SESSAO}=1; path=/; max-age=${UM_ANO_S}; SameSite=Lax`;
};

export const limparCookieSessao = () => {
  if (typeof document === "undefined") return;
  document.cookie = `${COOKIE_SESSAO}=; path=/; max-age=0; SameSite=Lax`;
};
