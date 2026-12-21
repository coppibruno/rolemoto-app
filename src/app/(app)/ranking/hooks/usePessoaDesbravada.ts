"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { carregarMalha } from "@/lib/desbravado/dados";
import type { Malha } from "@/lib/desbravado/desbravado";
import type { PessoaDesbravada } from "@/types/ranking-publico";
import { rankingService } from "../services/ranking.service";

/** Áreas por onde a pessoa já rodou (sem traçado) + a malha para desenhar. */
export const usePessoaDesbravada = (uid: string) => {
  const [dados, setDados] = useState<PessoaDesbravada | null>(null);
  const [malha, setMalha] = useState<Malha | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [naoEncontrado, setNaoEncontrado] = useState(false);

  useEffect(() => {
    let vivo = true;
    setCarregando(true);
    setErro(null);
    setNaoEncontrado(false);
    Promise.all([rankingService.pessoaDesbravada(uid), carregarMalha()])
      .then(([d, m]) => {
        if (!vivo) return;
        setDados(d);
        setMalha(m);
      })
      .catch((e) => {
        if (!vivo) return;
        if (e instanceof ApiError && e.status === 404) setNaoEncontrado(true);
        else setErro("Não deu para carregar.");
      })
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, [uid]);

  return { dados, malha, carregando, erro, naoEncontrado };
};
