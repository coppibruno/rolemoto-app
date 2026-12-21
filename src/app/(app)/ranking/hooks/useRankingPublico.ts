"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RankingPublico, TipoRankingPublico } from "@/types/ranking-publico";
import { rankingService } from "../services/ranking.service";

export const useRankingPublico = (tipo: TipoRankingPublico) => {
  const [ranking, setRanking] = useState<RankingPublico | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const pedido = useRef(0);

  const carregar = useCallback(async () => {
    const id = pedido.current + 1;
    pedido.current = id;
    setCarregando(true);
    setErro(null);
    try {
      const resposta = await rankingService.rankingPublico(tipo);
      if (id === pedido.current) setRanking(resposta);
    } catch {
      if (id !== pedido.current) return;
      setRanking(null);
      setErro("Não deu para carregar o ranking.");
    } finally {
      if (id === pedido.current) setCarregando(false);
    }
  }, [tipo]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return { ranking, carregando, erro, recarregar: carregar };
};
