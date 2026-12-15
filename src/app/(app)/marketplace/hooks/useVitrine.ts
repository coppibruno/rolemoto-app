"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { queryVitrine, type Ponto } from "@/lib/marketplace/formato";
import { posicaoAtual } from "@/lib/marketplace/localizacao";
import { FILTROS_VAZIOS, type Anuncio, type FiltrosVitrine } from "@/types/marketplace";
import { marketplaceService } from "../services/marketplace.service";

const CHAVE_PONTO = "marketplace:ponto";
const CHAVE_FILTROS = "marketplace:filtros";

const lerSessao = <T,>(chave: string): T | null => {
  try {
    const bruto = sessionStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
};

/** Vitrine: filtros, posição (GPS uma vez por sessão) e paginação. */
export const useVitrine = (habilitado: boolean) => {
  const [filtros, setFiltrosEstado] = useState<FiltrosVitrine>(FILTROS_VAZIOS);
  const [ponto, setPonto] = useState<Ponto | null>(null);
  const [pontoPronto, setPontoPronto] = useState(false);
  const [anuncios, setAnuncios] = useState<Anuncio[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const geracao = useRef(0);

  useEffect(() => {
    const salvos = lerSessao<FiltrosVitrine>(CHAVE_FILTROS);
    if (salvos) setFiltrosEstado({ ...FILTROS_VAZIOS, ...salvos });
    const salvo = lerSessao<Ponto>(CHAVE_PONTO);
    if (salvo) {
      setPonto(salvo);
      setPontoPronto(true);
      return;
    }
    void posicaoAtual().then((p) => {
      if (p) {
        setPonto(p);
        sessionStorage.setItem(CHAVE_PONTO, JSON.stringify(p));
      }
      setPontoPronto(true);
    });
  }, []);

  const setFiltros = useCallback((novo: FiltrosVitrine) => {
    setFiltrosEstado(novo);
    try {
      sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(novo));
    } catch {
      // sem sessionStorage: só não lembra.
    }
  }, []);

  const buscar = useCallback(
    async (deCursor: string | null) => {
      const minha = ++geracao.current;
      setCarregando(true);
      setErro(null);
      try {
        const r = await marketplaceService.vitrine(queryVitrine(filtros, ponto, deCursor));
        if (minha !== geracao.current) return;
        setAnuncios((atual) => (deCursor ? [...atual, ...r.anuncios] : r.anuncios));
        setCursor(r.proximoCursor);
        setTotal(r.total);
      } catch (e) {
        if (minha !== geracao.current) return;
        setErro(e instanceof ApiError ? e.message : "Não foi possível carregar os anúncios.");
      } finally {
        if (minha === geracao.current) setCarregando(false);
      }
    },
    [filtros, ponto],
  );

  // Busca com atraso curto enquanto a pessoa digita.
  useEffect(() => {
    if (!habilitado || !pontoPronto) return;
    const id = window.setTimeout(() => void buscar(null), 300);
    return () => window.clearTimeout(id);
  }, [habilitado, pontoPronto, buscar]);

  return {
    filtros,
    setFiltros,
    ponto,
    anuncios,
    total,
    carregando,
    erro,
    temMais: cursor !== null,
    carregarMais: () => (cursor ? buscar(cursor) : Promise.resolve()),
    recarregar: () => buscar(null),
  };
};
