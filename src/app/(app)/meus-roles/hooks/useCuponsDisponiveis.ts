"use client";

import { useCallback, useEffect, useState } from "react";
import { STORAGE_PONTO } from "@/app/(app)/feed/constants";
import type { CupomDisponivelItem } from "@/types/oferta-local";
import { meusRolesService } from "../services/meus-roles.service";

type Posicao = { lat: number; lng: number };

/** Posição que o Explorar já guardou; sem ela, tenta o GPS sem insistir. */
const lerPosicao = (): Promise<Posicao | null> =>
  new Promise((resolve) => {
    try {
      const bruto = sessionStorage.getItem(STORAGE_PONTO);
      if (bruto) {
        const ponto = JSON.parse(bruto) as Partial<Posicao>;
        if (typeof ponto.lat === "number" && typeof ponto.lng === "number") {
          resolve({ lat: ponto.lat, lng: ponto.lng });
          return;
        }
      }
    } catch {
      // segue para o GPS
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 120000 },
    );
  });

/** SPEC 091 AP15 — ofertas no ar agora, das mais perto para as mais longe. */
export const useCuponsDisponiveis = (ativo: boolean) => {
  const [itens, setItens] = useState<CupomDisponivelItem[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);
  const [ticket, setTicket] = useState(0);

  useEffect(() => {
    if (!ativo) return;
    let cancelado = false;
    setCarregando(true);
    setErro(false);
    void (async () => {
      try {
        const posicao = await lerPosicao();
        const r = await meusRolesService.cuponsDisponiveis(posicao);
        if (!cancelado) setItens(r.itens);
      } catch {
        if (!cancelado) setErro(true);
      } finally {
        if (!cancelado) setCarregando(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [ativo, ticket]);

  const recarregar = useCallback(() => setTicket((n) => n + 1), []);
  return { itens, carregando, erro, recarregar };
};
