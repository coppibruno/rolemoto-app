/**
 * SPEC 091 AP1 — as chaves da gravação guardada no aparelho levam o uid de
 * quem a iniciou. Uma conta nova que abre o app depois nunca herda (nem salva)
 * a gravação de outra.
 */
export const CHAVE_SESSAO_BASE = "rolemoto.telemetria.sessao";
export const CHAVE_RESUMO_BASE = "rolemoto.telemetria.resumo";
export const CHAVE_ESTADO_BASE = "rolemoto.gravacao.estado";
/** Quem iniciou a gravação em curso (para a parada pela notificação, sem login carregado). */
export const CHAVE_DONO_GRAVACAO = "rolemoto.telemetria.dono";

/** `base.uid`; sem uid, só a base (sessão ainda não restaurada). */
export const chaveDaConta = (base: string, uid: string | null | undefined): string =>
  uid ? `${base}.${uid}` : base;

/** O uid da chave, ou `null` quando é a chave antiga (sem uid). */
export const uidDaChave = (base: string, chave: string): string | null => {
  const prefixo = `${base}.`;
  return chave.startsWith(prefixo) && chave.length > prefixo.length
    ? chave.slice(prefixo.length)
    : null;
};
