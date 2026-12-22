"use client";

import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { registrarMetricaEvento } from "@/lib/metrica-evento";

/**
 * SPEC 091 AP13 — conta a abertura do link `/e/[id]` no navegador, depois de a
 * página carregar (os rastreadores de prévia do WhatsApp e do Instagram não contam).
 */
export const ContadorLinkEvento = ({ eventoId }: { eventoId: string }) => {
  const { firebaseUser, loading } = useAuth();
  useEffect(() => {
    if (loading) return;
    registrarMetricaEvento(eventoId, "link", Boolean(firebaseUser));
  }, [eventoId, firebaseUser, loading]);
  return null;
};
