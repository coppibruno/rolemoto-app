"use client";

import { useEffect, useState } from "react";

/** Instante atual (ms) corrigido pelo desvio do servidor, a cada segundo. */
export const useRelogio = (desvioMs: number): number => {
  const [agora, setAgora] = useState(() => Date.now() + desvioMs);

  useEffect(() => {
    setAgora(Date.now() + desvioMs);
    const id = window.setInterval(() => setAgora(Date.now() + desvioMs), 1000);
    return () => window.clearInterval(id);
  }, [desvioMs]);

  return agora;
};
