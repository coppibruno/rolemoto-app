"use client";

import { useCallback, useState } from "react";
import type { ItemAtividade } from "@/types/atividade";
import { urlDiretaAtividade } from "../compartilhar-atividade";

const TOAST_MS = 2500;

/** SPEC 081 — o aviãozinho abre a folha; aqui ficam o link e o aviso (toast). */
export const useCompartilharAtividade = (item: ItemAtividade) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const url = urlDiretaAtividade(item);

  const avisar = useCallback((mensagem: string) => {
    setFeedback(mensagem);
    window.setTimeout(() => setFeedback(null), TOAST_MS);
  }, []);

  const copiarLink = useCallback(async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      avisar("Link copiado");
    } catch {
      avisar("Não foi possível copiar o link");
    }
  }, [avisar, url]);

  return { podeCompartilhar: Boolean(url), copiarLink, avisar, feedback };
};
