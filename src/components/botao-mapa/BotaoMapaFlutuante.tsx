"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  EVENTO_CONTEXTO,
  destinoBotaoMapa,
  gravarFechado,
  lerContextoExplorar,
  lerFechado,
  mostrarBotaoMapa,
  type ContextoExplorar,
} from "@/lib/botao-mapa/botao-mapa";
import styles from "./botao-mapa.module.css";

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

export const BotaoMapaFlutuante = () => {
  const pathname = usePathname();
  const params = useSearchParams();
  // Começa escondido até ler o sessionStorage (evita piscar no SSR).
  const [fechado, setFechado] = useState<boolean | null>(null);
  const [contexto, setContexto] = useState<ContextoExplorar | null>(null);
  const [subida, setSubida] = useState<number | null>(null);

  useEffect(() => {
    setFechado(lerFechado());
    setContexto(lerContextoExplorar());
    const aoMudar = () => setContexto(lerContextoExplorar());
    window.addEventListener(EVENTO_CONTEXTO, aoMudar);
    return () => window.removeEventListener(EVENTO_CONTEXTO, aoMudar);
  }, []);

  // Fica acima dos banners fixos de baixo (rolê em andamento, ao vivo perto, atualizar/instalar app).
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

  const visivel = fechado === false && mostrarBotaoMapa(pathname, params.get("stories") === "1");
  if (!visivel) return null;

  return (
    <div
      className={styles.raiz}
      style={subida === null ? undefined : { bottom: `${subida + 12}px` }}
    >
      <Link href={destinoBotaoMapa(pathname, contexto)} className={styles.botao} aria-label="Abrir mapa">
        <span className="material-symbols-outlined" aria-hidden>map</span>
        <span className={styles.rotulo} aria-hidden>Mapa</span>
      </Link>
      <button
        type="button"
        className={styles.fechar}
        aria-label="Esconder botão do mapa"
        onClick={() => {
          gravarFechado();
          setFechado(true);
        }}
      >
        <span className="material-symbols-outlined" aria-hidden>close</span>
      </button>
    </div>
  );
};
