"use client";

import { useLayoutEffect, useState } from "react";
import { ABA_PADRAO, STORAGE_ABA } from "../constants";
import type { AbaFeed } from "../types";

const isAbaFeed = (valor: string): valor is AbaFeed =>
  valor === "roles" ||
  valor === "eventos" ||
  valor === "fotos" ||
  valor === "locais" ||
  valor === "servicos";

/** Links de push e de "voltar" abrem o Explorar numa aba: `/explorar?aba=locais`. */
export const abaDoLink = (): AbaFeed | null => {
  if (typeof window === "undefined") return null;
  const pedida = new URLSearchParams(window.location.search).get("aba");
  return pedida && isAbaFeed(pedida) ? pedida : null;
};

const lerAbaSalva = (): AbaFeed => {
  if (typeof window === "undefined") return ABA_PADRAO;
  const pedida = abaDoLink();
  if (pedida) return pedida;
  try {
    const salva = sessionStorage.getItem(STORAGE_ABA);
    if (salva && isAbaFeed(salva)) return salva;
  } catch {
    /* ignore */
  }
  return ABA_PADRAO;
};

export const useAbaFeed = () => {
  const [aba, setAbaState] = useState<AbaFeed>(ABA_PADRAO);

  useLayoutEffect(() => {
    setAbaState(lerAbaSalva());
  }, []);

  const setAba = (proxima: AbaFeed) => {
    setAbaState(proxima);
    // A URL acompanha a aba escolhida; senão, ao voltar, `?aba=` do link reabriria a aba antiga.
    if (abaDoLink()) {
      const url = new URL(window.location.href);
      url.searchParams.set("aba", proxima);
      window.history.replaceState(window.history.state, "", url);
    }
    try {
      sessionStorage.setItem(STORAGE_ABA, proxima);
    } catch {
      /* ignore */
    }
  };

  return { aba, setAba };
};
