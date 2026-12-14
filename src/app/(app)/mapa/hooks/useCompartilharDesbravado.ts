"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { compartilharArquivo, salvarArquivo, type ResultadoCompartilhar } from "@/lib/compartilhar";
import { linkAfiliado } from "@/lib/afiliado";
import type { DadosDesbravado, Malha } from "@/lib/desbravado/desbravado";
import { gerarImagemShareDesbravado, nomeArquivoShareDesbravado } from "@/lib/desbravado/gerar-imagem-share";

const TOAST_MS = 2500;
const TOAST = {
  salvo: "Imagem salva na galeria",
  desatualizado: "Atualize o app na Play Store para compartilhar",
  erro: "Não foi possível compartilhar",
} as const;

/** Código do convite no rodapé do pôster: não existe link por pessoa, então vale o geral. */
export const LINK_CONVITE_PADRAO = linkAfiliado("bemvindo").replace(/^https?:\/\//, "");

export const MODAL_COMPARTILHAR_DESBRAVADO = {
  titulo: "Compartilhar meu mapa",
  preparando: "Preparando imagem…",
  altPreview: "Prévia do mapa de onde já rodei",
  compartilhar: "Compartilhar",
  salvar: "Salvar no celular",
  fechar: "Fechar",
} as const;

export const useCompartilharDesbravado = (dados: DadosDesbravado | null, malha: Malha | null) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const ocupadoRef = useRef(false);
  const imagemRef = useRef<Promise<Blob> | null>(null);

  const pronto = Boolean(dados && malha);
  const gerar = useCallback(
    () =>
      gerarImagemShareDesbravado({
        dados: dados as DadosDesbravado,
        malha: malha as Malha,
        link: LINK_CONVITE_PADRAO,
      }),
    [dados, malha],
  );

  // Só gera quando o modal abre: o canvas de 1080×1920 não precisa ficar pronto antes.
  useEffect(() => {
    setPreviewUrl(null);
    imagemRef.current = null;
    if (!aberto || !pronto) return;
    let ativo = true;
    let url: string | null = null;
    const promessa = gerar();
    imagemRef.current = promessa;
    promessa
      .then((blob) => {
        if (!ativo) return;
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [aberto, pronto, gerar]);

  const mostrar = useCallback((mensagem: string) => {
    setFeedback(mensagem);
    window.setTimeout(() => setFeedback(null), TOAST_MS);
  }, []);

  const executar = useCallback(
    async (acao: (arquivo: File, texto: string) => Promise<ResultadoCompartilhar>) => {
      if (!pronto || ocupadoRef.current) return;
      ocupadoRef.current = true;
      setOcupado(true);
      try {
        const blob = await (imagemRef.current ?? gerar()).catch(() => gerar());
        const arquivo = new File([blob], nomeArquivoShareDesbravado(), { type: "image/png" });
        const resultado = await acao(arquivo, "Meu mapa de onde já rodei no Rolê Moto");
        if (resultado === "salvo") mostrar(TOAST.salvo);
        else if (resultado === "desatualizado") mostrar(TOAST.desatualizado);
        else if (resultado === "erro") mostrar(TOAST.erro);
        if (resultado === "compartilhado" || resultado === "salvo") setAberto(false);
      } catch {
        mostrar(TOAST.erro);
      } finally {
        ocupadoRef.current = false;
        setOcupado(false);
      }
    },
    [pronto, gerar, mostrar],
  );

  return {
    abrir: () => pronto && setAberto(true),
    fechar: () => setAberto(false),
    aberto,
    ocupado,
    previewUrl,
    feedback,
    compartilhar: () => executar(compartilharArquivo),
    salvar: () => executar(salvarArquivo),
  };
};
