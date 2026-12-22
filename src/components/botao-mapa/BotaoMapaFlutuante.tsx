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
import { useSubidaBanners } from "./useSubidaBanners";
import styles from "./botao-mapa.module.css";

export const BotaoMapaFlutuante = () => {
  const pathname = usePathname();
  const params = useSearchParams();
  // Começa escondido até ler o sessionStorage (evita piscar no SSR).
  const [fechado, setFechado] = useState<boolean | null>(null);
  const [contexto, setContexto] = useState<ContextoExplorar | null>(null);
  // Fica acima dos banners fixos de baixo (rolê em andamento, ao vivo perto, atualizar/instalar app).
  const subida = useSubidaBanners();

  useEffect(() => {
    setFechado(lerFechado());
    setContexto(lerContextoExplorar());
    const aoMudar = () => setContexto(lerContextoExplorar());
    window.addEventListener(EVENTO_CONTEXTO, aoMudar);
    return () => window.removeEventListener(EVENTO_CONTEXTO, aoMudar);
  }, []);

  const visivel = fechado === false && mostrarBotaoMapa(pathname, params.get("stories") === "1");

  // O fim da rolagem reserva o espaço do que está fixo embaixo; sem isso o último botão da tela ficava tampado.
  useEffect(() => {
    const raiz = document.documentElement;
    const base = subida === null ? "80px + env(safe-area-inset-bottom, 0px)" : `${subida}px`;
    raiz.style.setProperty("--reserva-rodape", `calc(${base} + ${visivel ? 88 : 16}px)`);
    return () => {
      raiz.style.removeProperty("--reserva-rodape");
    };
  }, [subida, visivel]);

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
