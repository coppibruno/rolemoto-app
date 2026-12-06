"use client";

import { useCallback, useEffect, useState } from "react";
import { STORAGE_PONTO } from "@/app/(app)/feed/constants";
import { eventosService } from "@/app/(app)/feed/services/eventos.service";
import { usePontoSugestao, type PontoSugestao } from "@/app/(app)/pilotos/hooks/usePontoSugestao";
import { api } from "@/lib/api";
import type { EventoFeedItem } from "@/types/evento";
import { montarItensPerto, RAIO_PERTO_KM, type ItemPerto } from "../perto-de-voce";

type Fase = "carregando" | "ok" | "erro";
export type PedidoLocalizacao = "parado" | "pedindo" | "negado";

const buscar = async (ponto: PontoSugestao | null): Promise<ItemPerto[]> => {
  const eventos = ponto
    ? await eventosService.listar({ lat: ponto.lat, lng: ponto.lng, raioKm: RAIO_PERTO_KM })
    : await api<EventoFeedItem[]>("/eventos");
  return montarItensPerto({ eventos });
};

export const usePertoDeVoce = () => {
  const local = usePontoSugestao();
  const [pontoManual, setPontoManual] = useState<PontoSugestao | null>(null);
  const ponto = pontoManual ?? local.ponto;
  const [itens, setItens] = useState<ItemPerto[]>([]);
  const [fase, setFase] = useState<Fase>("carregando");
  const [pedido, setPedido] = useState<PedidoLocalizacao>("parado");

  useEffect(() => {
    if (!local.pronto) return;
    let ativo = true;
    setFase("carregando");
    buscar(ponto)
      .then((lista) => {
        if (!ativo) return;
        setItens(lista);
        setFase("ok");
      })
      .catch(() => {
        if (ativo) setFase("erro");
      });
    return () => {
      ativo = false;
    };
  }, [local.pronto, ponto]);

  const usarLocalizacao = useCallback(() => {
    if (!navigator.geolocation) {
      setPedido("negado");
      return;
    }
    setPedido("pedindo");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const novo = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        try {
          sessionStorage.setItem(
            STORAGE_PONTO,
            JSON.stringify({ ...novo, label: "Sua localização", origem: "gps" }),
          );
        } catch {
          /* sem storage: vale só nesta tela */
        }
        setPedido("parado");
        setPontoManual(novo);
      },
      () => setPedido("negado"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }, []);

  return {
    itens,
    fase,
    pronto: local.pronto,
    comLocalizacao: ponto !== null,
    pedido,
    usarLocalizacao,
  };
};
