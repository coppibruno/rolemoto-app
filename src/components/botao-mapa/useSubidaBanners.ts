"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const SELETOR_BANNERS = "[data-banner-pwa],[data-aviso-atualizar-app],[data-banner-inferior]";

/** Topo (em px da tela) do banner fixo mais alto, ou null quando não há banner embaixo. */
const topoDosBanners = (): number | null => {
  let topo: number | null = null;
  document.querySelectorAll<HTMLElement>(SELETOR_BANNERS).forEach((el) => {
    if (getComputedStyle(el).position !== "fixed") return;
    const { top, height } = el.getBoundingClientRect();
    if (height === 0) return;
    topo = topo === null ? top : Math.min(topo, top);
  });
  return topo;
};

/**
 * Distância (px) do fim da tela até o topo do banner fixo mais alto; null sem banner.
 * Quem fica fixo embaixo (botão do Mapa, botões e cards do Mapa) sobe com ela.
 */
export const useSubidaBanners = (): number | null => {
  const pathname = usePathname();
  const [subida, setSubida] = useState<number | null>(null);

  useEffect(() => {
    let quadro = 0;
    const medir = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const topo = topoDosBanners();
        setSubida(topo === null ? null : Math.round(window.innerHeight - topo));
      });
    };
    medir();
    const mutacoes = new MutationObserver(medir);
    mutacoes.observe(document.body, { childList: true, subtree: true });
    const tamanhos = new ResizeObserver(medir);
    document.querySelectorAll(SELETOR_BANNERS).forEach((el) => tamanhos.observe(el));
    window.addEventListener("resize", medir);
    return () => {
      cancelAnimationFrame(quadro);
      mutacoes.disconnect();
      tamanhos.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [pathname]);

  return subida;
};
