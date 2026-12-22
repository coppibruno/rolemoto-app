"use client";

import { useCallback, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { ofertaLocalService } from "@/app/(app)/locais/services/oferta-local.service";
import type { CupomOferta } from "@/types/oferta-local";

type Alvo = { localId: string; ofertaId: string; titulo: string; rotulo: string };

/** Abre o cupom (o código) de qualquer negócio, direto da Agenda. Não exige check-in (SPEC 091 Q12). */
export const useAbrirCupomAgenda = (aoSairDoAr: () => void) => {
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const [cupom, setCupom] = useState<CupomOferta | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const pedido = useRef(0);

  const fechar = useCallback(() => {
    pedido.current += 1;
    setAlvo(null);
    setCupom(null);
    setErro(null);
  }, []);

  const abrir = useCallback(
    async (novo: Alvo) => {
      const meu = ++pedido.current;
      setAlvo(novo);
      setCupom(null);
      setErro(null);
      try {
        const r = await ofertaLocalService.abrirCupom(novo.localId, novo.ofertaId);
        if (meu === pedido.current) setCupom(r);
      } catch (e) {
        if (meu !== pedido.current) return;
        if (e instanceof ApiError && (e.status === 409 || e.status === 404)) {
          fechar();
          aoSairDoAr();
          return;
        }
        setErro(e instanceof ApiError ? e.message : "Não foi possível abrir o cupom.");
      }
    },
    [aoSairDoAr, fechar],
  );

  return { alvo, cupom, erro, abrir, fechar };
};
