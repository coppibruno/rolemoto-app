"use client";

import { useCallback, useEffect, useState } from "react";
import type { CupomUsadoItem } from "@/types/oferta-local";
import { meusRolesService } from "../services/meus-roles.service";

/** "Usados": confirmados no caixa pelo "Já usei". */
export const useCuponsUsados = (ativo: boolean) => {
  const [itens, setItens] = useState<CupomUsadoItem[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);
  const [ticket, setTicket] = useState(0);

  useEffect(() => {
    if (!ativo) return;
    let cancelado = false;
    setCarregando(true);
    setErro(false);
    meusRolesService
      .cuponsUsados()
      .then((r) => !cancelado && setItens(r.itens))
      .catch(() => !cancelado && setErro(true))
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [ativo, ticket]);

  const recarregar = useCallback(() => setTicket((n) => n + 1), []);
  return { itens, carregando, erro, recarregar };
};
