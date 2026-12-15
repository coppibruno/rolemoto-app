"use client";

import { useCallback, useEffect, useState } from "react";
import { marketplaceService } from "@/app/(app)/marketplace/services/marketplace.service";
import { ouvirNaoLidasMudaram, ouvirPushRecebido } from "@/lib/eventos-mensagens";

const INTERVALO_MS = 30_000;

/** SPEC 084 — conversas do marketplace com mensagem não lida (selo do atalho no Início). */
export const useMarketplaceNaoLidas = (habilitado: boolean) => {
  const [total, setTotal] = useState(0);

  const buscar = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    try {
      setTotal((await marketplaceService.naoLidas()).total);
    } catch {
      // Selo é acessório: mantém o último valor.
    }
  }, []);

  useEffect(() => {
    if (!habilitado) return;
    void buscar();
    const aoVoltar = () => void buscar();
    const intervalo = window.setInterval(aoVoltar, INTERVALO_MS);
    document.addEventListener("visibilitychange", aoVoltar);
    const pararPush = ouvirPushRecebido(aoVoltar);
    const pararLidas = ouvirNaoLidasMudaram(aoVoltar);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", aoVoltar);
      pararPush();
      pararLidas();
    };
  }, [habilitado, buscar]);

  return habilitado ? total : 0;
};
