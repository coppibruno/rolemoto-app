"use client";

import { useEffect, useRef, useState } from "react";
import type { LinhaPiloto } from "@/types/seguir";
import { mochilinhaService } from "../services/mochilinha.service";

export type FaseBuscaPiloto = "curto" | "carregando" | "ok" | "vazio" | "erro";

/** Busca da SPEC 053 filtrada a contas piloto, com debounce de 300 ms. */
export const useBuscaPilotoMochilinha = () => {
  const [texto, setTexto] = useState("");
  const [itens, setItens] = useState<LinhaPiloto[]>([]);
  const [fase, setFase] = useState<FaseBuscaPiloto>("curto");
  const pedido = useRef(0);

  const termo = texto.trim().replace(/^@+/, "");

  useEffect(() => {
    pedido.current += 1;
    const id = pedido.current;
    if (termo.length < 2) {
      setItens([]);
      setFase("curto");
      return;
    }
    setFase("carregando");
    const timer = window.setTimeout(async () => {
      try {
        const resposta = await mochilinhaService.buscarPilotos(termo);
        if (id !== pedido.current) return;
        setItens(resposta.itens);
        setFase(resposta.itens.length === 0 ? "vazio" : "ok");
      } catch {
        if (id !== pedido.current) return;
        setItens([]);
        setFase("erro");
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [termo]);

  return { texto, setTexto, itens, fase };
};
