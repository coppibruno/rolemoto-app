"use client";

import { useCallback, useEffect, useState } from "react";
import { filtrosParaFotos, fotosService, type ItemFoto } from "../services/fotos.service";
import type { PontoFeed, RaioKm } from "../types";

type Params = {
  ponto: PontoFeed | null;
  raioKm: RaioKm;
  busca: string;
  ativo: boolean;
};

/** SPEC 087 — aba Fotos: um card por álbum, paginação por cursor. */
export const useListaFotos = ({ ponto, raioKm, busca, ativo }: Params) => {
  const [itens, setItens] = useState<ItemFoto[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ticket, setTicket] = useState(0);

  const recarregar = useCallback(() => setTicket((n) => n + 1), []);

  useEffect(() => {
    if (!ativo) return;
    const query = filtrosParaFotos({ ponto, raioKm, busca }, null);
    if (!query) {
      setItens([]);
      setCursor(null);
      setCarregando(false);
      return;
    }
    let cancelado = false;
    setCarregando(true);
    setErro(null);
    fotosService
      .listar(query)
      .then((pagina) => {
        if (cancelado) return;
        setItens(pagina.itens);
        setCursor(pagina.proximoCursor);
      })
      .catch(() => {
        if (cancelado) return;
        setItens([]);
        setCursor(null);
        setErro("Não foi possível carregar os álbuns");
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [ativo, ponto?.lat, ponto?.lng, raioKm, busca, ticket]);

  const carregarMais = useCallback(() => {
    if (!cursor || carregandoMais) return;
    const query = filtrosParaFotos({ ponto, raioKm, busca }, cursor);
    if (!query) return;
    setCarregandoMais(true);
    fotosService
      .listar(query)
      .then((pagina) => {
        setItens((atual) => [...atual, ...pagina.itens]);
        setCursor(pagina.proximoCursor);
      })
      .catch(() => setErro("Não foi possível carregar mais álbuns"))
      .finally(() => setCarregandoMais(false));
  }, [cursor, carregandoMais, ponto, raioKm, busca]);

  return { itens, carregando, carregandoMais, erro, temMais: cursor !== null, carregarMais, recarregar };
};
