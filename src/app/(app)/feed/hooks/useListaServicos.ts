"use client";

import { useCallback, useEffect, useState } from "react";
import { guardarCache, useHidratarCache } from "@/hooks/useCacheRetorno";
import type { CategoriaServico, ServicoItem } from "@/types/local";
import { servicosService } from "@/app/(app)/servicos/services/servicos.service";
import type { PontoFeed, RaioKm } from "../types";

type Params = {
  ponto: PontoFeed | null;
  raioKm: RaioKm;
  busca: string;
  categoria: CategoriaServico | null;
  ativo: boolean;
};

/** SPEC 076 CR1 — aba Serviços do Explorar. Só busca com a aba ativa. */
export const useListaServicos = ({ ponto, raioKm, busca, categoria, ativo }: Params) => {
  const [itens, setItens] = useState<ServicoItem[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ticket, setTicket] = useState(0);

  const recarregar = useCallback(() => setTicket((n) => n + 1), []);

  const chave =
    ativo && ponto
      ? `feed:servicos:${ponto.lat}:${ponto.lng}:${String(raioKm)}:${busca}:${categoria ?? ""}`
      : null;

  useHidratarCache<ServicoItem[]>(
    chave,
    setItens,
    () => setItens((atual) => (atual.length === 0 ? atual : [])),
  );

  useEffect(() => {
    if (!ativo) return;
    if (!ponto) {
      setItens([]);
      setCarregando(false);
      setErro(null);
      return;
    }

    let cancelado = false;
    setCarregando(true);
    setErro(null);

    servicosService
      .listar({
        categoria,
        q: busca,
        ponto: { lat: ponto.lat, lng: ponto.lng },
        raioKm,
      })
      .then((dados) => {
        if (cancelado) return;
        setItens(dados);
        if (chave) guardarCache(chave, dados);
      })
      .catch(() => {
        if (!cancelado) {
          setItens([]);
          setErro("Não foi possível carregar os serviços");
        }
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [ativo, ponto?.lat, ponto?.lng, raioKm, busca, categoria, ticket]);

  return { itens, carregando, erro, recarregar };
};
