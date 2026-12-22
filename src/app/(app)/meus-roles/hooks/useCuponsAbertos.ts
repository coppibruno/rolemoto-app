"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CupomAbertoItem, PeriodoCupons } from "@/types/oferta-local";
import { meusRolesService } from "../services/meus-roles.service";

const ATRASO_BUSCA_MS = 300;

/** SPEC 091 AP15 — "Já abri": 20 por vez, filtros por período e nome do negócio. */
export const useCuponsAbertos = (ativo: boolean) => {
  const [itens, setItens] = useState<CupomAbertoItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);
  const [periodo, setPeriodo] = useState<PeriodoCupons>("tudo");
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const geracao = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setBuscaAplicada(busca), ATRASO_BUSCA_MS);
    return () => clearTimeout(t);
  }, [busca]);

  const buscar = useCallback(
    async (apos: string | null) => {
      const minha = ++geracao.current;
      setCarregando(true);
      setErro(false);
      try {
        const r = await meusRolesService.cuponsAbertos({ periodo, busca: buscaAplicada, cursor: apos });
        if (minha !== geracao.current) return;
        setItens((atual) => (apos ? [...atual, ...r.itens] : r.itens));
        setCursor(r.proximoCursor);
      } catch {
        if (minha === geracao.current) setErro(true);
      } finally {
        if (minha === geracao.current) setCarregando(false);
      }
    },
    [periodo, buscaAplicada],
  );

  useEffect(() => {
    if (!ativo) return;
    void buscar(null);
  }, [ativo, buscar]);

  const carregarMais = useCallback(() => {
    if (cursor && !carregando) void buscar(cursor);
  }, [buscar, carregando, cursor]);

  return {
    itens,
    carregando,
    erro,
    periodo,
    setPeriodo,
    busca,
    setBusca,
    temMais: cursor !== null,
    carregarMais,
    recarregar: () => void buscar(null),
  };
};
