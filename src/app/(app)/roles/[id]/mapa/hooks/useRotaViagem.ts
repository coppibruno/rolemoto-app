"use client";

import { useEffect, useState } from "react";
import { buscarRota, lerRotaGuardada } from "@/lib/mapa-viagem/rota";
import type { Coord } from "@/lib/mapa-viagem/viagem";

/** Traçado pelas ruas; `null` enquanto não chega (o mapa usa a linha reta). */
export const useRotaViagem = (roleId: string, pontos: Coord[]): Coord[] | null => {
  const [rota, setRota] = useState<Coord[] | null>(null);
  const assinatura = pontos.map((p) => `${p.lat},${p.lng}`).join("|");

  useEffect(() => {
    if (pontos.length < 2) return;
    let ativo = true;
    setRota(lerRotaGuardada(roleId, pontos));
    void buscarRota(roleId, pontos).then((nova) => {
      if (ativo && nova) setRota(nova);
    });
    return () => {
      ativo = false;
    };
    // `assinatura` representa o conteúdo de `pontos`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleId, assinatura]);

  return rota;
};
