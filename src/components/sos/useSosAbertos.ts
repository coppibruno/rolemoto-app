"use client";

import { useCallback, useEffect, useState } from "react";
import { sosService } from "@/app/(app)/services/sos.service";
import type { SosItem } from "@/types/sos";
import { INTERVALO_SOS_MS } from "./constants";

/**
 * SOS abertos do rolê, recarregados a cada 20 s enquanto `ativo`.
 * Falha (flag desligada, sem acesso, rede) = lista vazia, sem erro na tela.
 */
export const useSosAbertos = (roleId: string | null, ativo: boolean) => {
  const [abertos, setAbertos] = useState<SosItem[]>([]);
  const [ticket, setTicket] = useState(0);

  const recarregar = useCallback(() => setTicket((n) => n + 1), []);

  useEffect(() => {
    if (!roleId || !ativo) {
      setAbertos([]);
      return;
    }
    let cancelado = false;
    sosService
      .listar(roleId)
      .then((lista) => {
        if (!cancelado) setAbertos(lista.abertos);
      })
      .catch(() => {
        if (!cancelado) setAbertos([]);
      });
    return () => {
      cancelado = true;
    };
  }, [roleId, ativo, ticket]);

  useEffect(() => {
    if (!roleId || !ativo) return;
    const id = window.setInterval(recarregar, INTERVALO_SOS_MS);
    return () => window.clearInterval(id);
  }, [roleId, ativo, recarregar]);

  return { abertos, recarregar };
};
