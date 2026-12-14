"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { relampagoService } from "@/lib/mapa/relampago.service";
import type { Coord, RaioMapaKm, RelampagoMapa } from "@/lib/mapa/tipos";

/** Q17: polling de 30 s, só com o Mapa aberto e em primeiro plano. */
export const INTERVALO_POLLING_RELAMPAGO_MS = 30 * 1000;

type Entrada = { centro: Coord | null; raioKm: RaioMapaKm; ativo: boolean };

/** Relâmpagos ativos no raio. Atualiza de 30 em 30 s, ao voltar ao app e após qualquer ação. */
export const useRelampagos = ({ centro, raioKm, ativo }: Entrada) => {
  const [relampagos, setRelampagos] = useState<RelampagoMapa[]>([]);
  const ultima = useRef(0);
  const assinatura = useRef("");

  const lat = centro?.lat;
  const lng = centro?.lng;

  const atualizar = useCallback(async () => {
    if (lat === undefined || lng === undefined) return;
    const numero = ++ultima.current;
    try {
      const lista = await relampagoService.listar({ lat, lng, raioKm });
      if (numero !== ultima.current) return;
      // Só troca o estado se mudou: evita redesenhar os marcadores nativos à toa.
      const chave = JSON.stringify(lista);
      if (chave === assinatura.current) return;
      assinatura.current = chave;
      setRelampagos(lista);
    } catch {
      // Erro de rede num polling não derruba o mapa: tenta de novo no próximo ciclo.
    }
  }, [lat, lng, raioKm]);

  useEffect(() => {
    if (!ativo) return;
    void atualizar();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void atualizar();
    }, INTERVALO_POLLING_RELAMPAGO_MS);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void atualizar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [ativo, atualizar]);

  /** Mostra na hora o que acabou de ser criado, sem esperar o próximo ciclo. */
  const adicionar = useCallback((r: RelampagoMapa) => {
    assinatura.current = "";
    setRelampagos((atual) => [...atual.filter((x) => x.id !== r.id), r]);
  }, []);

  return { relampagos, atualizar, adicionar };
};
