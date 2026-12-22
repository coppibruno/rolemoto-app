"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import type { PainelEvento } from "@/types/painel-evento";
import { eventoDetalheService } from "../../services/evento-detalhe.service";

export const usePainelEvento = (id: string) => {
  const [painel, setPainel] = useState<PainelEvento | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    eventoDetalheService
      .painel(id)
      .then((p) => {
        if (ativo) setPainel(p);
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof ApiError ? e.message : "Não foi possível carregar o painel.");
      });
    return () => {
      ativo = false;
    };
  }, [id]);

  return { painel, erro, carregando: !painel && !erro };
};
