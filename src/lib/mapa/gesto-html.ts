type AlvoToque = Pick<EventTarget, "addEventListener" | "removeEventListener">;
type ElementoMapa = EventTarget & { style: { pointerEvents: string } };

/**
 * No Android o mapa nativo fica atrás do WebView e o plugin pergunta, a CADA movimento do dedo,
 * se o que está embaixo é o mapa (`document.elementFromPoint`). Um arrasto que começa num elemento
 * HTML (ex.: chips de filtro) e termina sobre o mapa era partido no meio: o WebView recebia o
 * começo e nunca o fim, e nenhuma tela rolava mais até fechar o app.
 *
 * Enquanto dura um gesto que começou no HTML, o mapa sai do `elementFromPoint`: o gesto inteiro
 * fica no WebView. Toque que começa no mapa não chega ao WebView, então não passa por aqui.
 */
export const manterGestoNoHtml = (mapa: ElementoMapa, documento: AlvoToque = document) => {
  const aoTocar = (evento: Event) => {
    if (evento.target !== mapa) mapa.style.pointerEvents = "none";
  };
  const aoSoltar = (evento: Event) => {
    if ((evento as TouchEvent).touches.length === 0) mapa.style.pointerEvents = "";
  };
  documento.addEventListener("touchstart", aoTocar, { capture: true, passive: true });
  documento.addEventListener("touchend", aoSoltar, { capture: true, passive: true });
  documento.addEventListener("touchcancel", aoSoltar, { capture: true, passive: true });
  return () => {
    documento.removeEventListener("touchstart", aoTocar, { capture: true });
    documento.removeEventListener("touchend", aoSoltar, { capture: true });
    documento.removeEventListener("touchcancel", aoSoltar, { capture: true });
    mapa.style.pointerEvents = "";
  };
};
