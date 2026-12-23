const ENTROU_NO_ROLE = "rolemoto:entrou-no-role";

/** Entrada ou pedido de vaga gravado: a Agenda aberta busca de novo. */
export const avisarEntradaNoRole = (): void => {
  window.dispatchEvent(new Event(ENTROU_NO_ROLE));
};

export const ouvirEntradaNoRole = (fn: () => void): (() => void) => {
  window.addEventListener(ENTROU_NO_ROLE, fn);
  return () => window.removeEventListener(ENTROU_NO_ROLE, fn);
};
