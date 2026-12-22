"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

const SELETOR_ITEM = "[data-foto-item]";

/**
 * Mantém a foto da tela parada enquanto as de cima entram ou mudam de altura.
 * `estilo` vai no contêiner: a âncora do navegador só liga depois do primeiro ajuste.
 */
export const useAncoraRolagem = (
  containerRef: RefObject<HTMLDivElement | null>,
  alvoId: string,
  ids: string[],
  completa: boolean,
) => {
  const [ajustada, setAjustada] = useState(false);
  const alturas = useRef(new WeakMap<Element, number>());

  // As mais novas entraram acima da foto aberta, que antes era a primeira.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!completa || ajustada || !container) return;
    const itens = Array.from(container.querySelectorAll<HTMLElement>(SELETOR_ITEM));
    const alvo = itens.find((el) => el.dataset.fotoItem === alvoId);
    if (alvo && itens[0]) {
      container.scrollTop += alvo.getBoundingClientRect().top - itens[0].getBoundingClientRect().top;
    }
    setAjustada(true);
  }, [completa, ajustada, alvoId, containerRef]);

  // Safari antigo não tem overflow-anchor: compensa à mão o que cresceu acima da tela.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || CSS.supports("overflow-anchor", "auto")) return;
    // Se o conteúdo encolhe perto do fim, o navegador já corta o scrollTop antes do
    // observador rodar; por isso a conta parte da última posição vista, não da atual.
    let posicao = container.scrollTop;
    const aoRolar = () => {
      posicao = container.scrollTop;
    };
    container.addEventListener("scroll", aoRolar, { passive: true });
    const observador = new ResizeObserver((entradas) => {
      const cortado = posicao - container.scrollTop;
      const topo = container.getBoundingClientRect().top + cortado;
      const mudancas = entradas
        .map(({ target }) => ({ el: target, caixa: target.getBoundingClientRect() }))
        .sort((a, b) => a.caixa.top - b.caixa.top);
      let acumulado = 0;
      let ajuste = 0;
      for (const { el, caixa } of mudancas) {
        const antes = alturas.current.get(el);
        alturas.current.set(el, caixa.height);
        if (antes === undefined) continue;
        acumulado += caixa.height - antes;
        if (caixa.bottom - acumulado <= topo + 1) ajuste = acumulado;
      }
      if (ajuste === 0) return;
      container.scrollTop = posicao + ajuste;
      posicao = container.scrollTop;
    });
    container.querySelectorAll(SELETOR_ITEM).forEach((el) => observador.observe(el));
    return () => {
      container.removeEventListener("scroll", aoRolar);
      observador.disconnect();
    };
  }, [ids, containerRef]);

  return { overflowAnchor: ajustada ? "auto" : "none" } as const;
};
