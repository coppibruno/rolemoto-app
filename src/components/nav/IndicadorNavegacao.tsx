"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cliqueNavegaParaOutraTela } from "@/lib/navegacao/clique-navegacao";
import styles from "./indicador-navegacao.module.css";

/** Depois disso o toque ganha o aviso de conexão lenta. */
const AVISO_LENTO_MS = 3_500;
/** Desiste do indicador se o roteador nunca responder. */
const DESISTIR_MS = 60_000;
/** Tempo do aviso de sem conexão. */
const AVISO_OFFLINE_MS = 4_000;

type Estado = "parado" | "navegando" | "lento" | "offline";

/**
 * Feedback imediato ao tocar num link do app. O Next só troca de tela quando o
 * servidor responde; na serra, com sinal ruim, o toque parecia ignorado.
 */
export const IndicadorNavegacao = () => {
  const pathname = usePathname();
  const [estado, setEstado] = useState<Estado>("parado");

  useEffect(() => {
    setEstado("parado");
  }, [pathname]);

  useEffect(() => {
    const aoClicar = (evento: MouseEvent) => {
      const alvo = evento.target;
      if (!(alvo instanceof Element)) return;
      const ancora = alvo.closest("a[href]");
      if (!(ancora instanceof HTMLAnchorElement)) return;
      const navega = cliqueNavegaParaOutraTela(
        evento,
        {
          href: ancora.href,
          target: ancora.getAttribute("target"),
          hasDownload: ancora.hasAttribute("download"),
        },
        { origin: window.location.origin, pathname: window.location.pathname },
      );
      if (!navega) return;
      if (navigator.onLine === false) {
        // Sem rede o Next cai num reload completo e a tela fica branca.
        evento.preventDefault();
        setEstado("offline");
        return;
      }
      setEstado("navegando");
    };
    const aoVoltar = () => setEstado("parado");
    document.addEventListener("click", aoClicar, true);
    window.addEventListener("popstate", aoVoltar);
    return () => {
      document.removeEventListener("click", aoClicar, true);
      window.removeEventListener("popstate", aoVoltar);
    };
  }, []);

  useEffect(() => {
    if (estado === "parado") return;
    const lento =
      estado === "navegando"
        ? setTimeout(() => setEstado("lento"), AVISO_LENTO_MS)
        : undefined;
    const desistir = setTimeout(
      () => setEstado("parado"),
      estado === "offline" ? AVISO_OFFLINE_MS : DESISTIR_MS,
    );
    return () => {
      clearTimeout(lento);
      clearTimeout(desistir);
    };
  }, [estado]);

  if (estado === "parado") return null;

  if (estado === "offline") {
    return (
      <div className={styles.aviso} role="status">
        <span className="material-symbols-outlined" aria-hidden>
          wifi_off
        </span>
        Sem conexão. Tente de novo quando o sinal voltar.
      </div>
    );
  }

  return (
    <>
      <div
        className={styles.barra}
        role="progressbar"
        aria-label="Abrindo tela"
        data-indicador-navegacao
      />
      {estado === "lento" ? (
        <div className={styles.aviso} role="status">
          <span className="material-symbols-outlined" aria-hidden>
            network_check
          </span>
          Conexão lenta. Abrindo…
        </div>
      ) : null}
    </>
  );
};
