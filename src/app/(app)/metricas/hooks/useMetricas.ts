"use client";

import { useCallback, useEffect, useState } from "react";
import type { MetricasApp, PeriodoMetricas } from "@/types/metricas-app";
import { metricasService } from "../services/metricas.service";

export const useMetricas = () => {
  const [dias, setDias] = useState<PeriodoMetricas>(30);
  const [dados, setDados] = useState<MetricasApp | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async (periodo: PeriodoMetricas) => {
    setCarregando(true);
    setErro(null);
    try {
      setDados(await metricasService.carregar(periodo));
    } catch {
      setErro("Não deu para carregar as métricas.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar(dias);
  }, [carregar, dias]);

  return { dias, setDias, dados, carregando, erro, recarregar: () => carregar(dias) };
};
