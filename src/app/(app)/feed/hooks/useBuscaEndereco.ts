"use client";

import { useEffect, useState } from "react";
import { geocodeService, type SugestaoEndereco } from "../services/geocode.service";

const DEBOUNCE_MS = 400;

export const useBuscaEndereco = () => {
  const [texto, setTexto] = useState("");
  const [sugestoes, setSugestoes] = useState<SugestaoEndereco[]>([]);
  const [buscando, setBuscando] = useState(false);
  /** `true` quando a busca do texto atual terminou (com ou sem resultado). */
  const [concluida, setConcluida] = useState(false);
  const [imediata, setImediata] = useState(0);

  useEffect(() => {
    setConcluida(false);
    if (texto.trim().length < 3) {
      setSugestoes([]);
      setBuscando(false);
      return;
    }

    let atual = true;
    // Enter (`buscarAgora`) pula a espera do debounce.
    const espera = imediata > 0 ? 0 : DEBOUNCE_MS;
    const id = window.setTimeout(async () => {
      setBuscando(true);
      const itens = await geocodeService.buscar(texto);
      if (!atual) return;
      setSugestoes(itens);
      setBuscando(false);
      setConcluida(true);
    }, espera);

    return () => {
      atual = false;
      window.clearTimeout(id);
    };
  }, [texto, imediata]);

  const buscarAgora = () => setImediata((n) => n + 1);

  const limpar = () => {
    setTexto("");
    setSugestoes([]);
  };

  return { texto, setTexto, sugestoes, buscando, concluida, buscarAgora, limpar };
};
