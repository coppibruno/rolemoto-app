"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  compartilharArquivo,
  salvarArquivo,
  type ResultadoCompartilhar,
} from "@/lib/compartilhar";
import { textoConviteEvento, urlConviteEvento } from "@/lib/convite-evento";
import { gerarImagemShareEvento, nomeArquivoShareEvento } from "@/lib/evento/gerar-imagem-share";
import type { DadosImagemEvento } from "@/lib/evento/imagem-share-evento";
import { TOAST_COMPARTILHAR_EVENTO as TOAST } from "../constants";

const TOAST_MS = 4000;

const copiar = async (texto: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
};

const textoDe = (dados: DadosImagemEvento) =>
  textoConviteEvento({
    id: dados.id,
    titulo: dados.titulo,
    dataHoraAbertura: dados.dataHoraAbertura,
    dataHoraEncerramento: dados.dataHoraEncerramento,
    localNome: dados.localNome,
    localEndereco: dados.localEndereco,
  });

/**
 * Arte de story do evento + link na área de transferência.
 * A imagem só é gerada quando o modal abre (não baixa a capa à toa).
 * Ao compartilhar, o link vai junto copiado: no story é só usar o adesivo "Link" e colar.
 */
export const useCompartilharImagemEvento = (dados: DadosImagemEvento) => {
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const imagemRef = useRef<Promise<Blob> | null>(null);
  const ocupadoRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    let url: string | null = null;
    const promessa = gerarImagemShareEvento(dados);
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
      imagemRef.current = null;
      setPreviewUrl(null);
      if (url) URL.revokeObjectURL(url);
    };
  }, [aberto, dados]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const mostrar = useCallback((mensagem: string) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setFeedback(mensagem);
    timerRef.current = window.setTimeout(() => setFeedback(null), TOAST_MS);
  }, []);

  const executar = useCallback(
    async (
      acao: (arquivo: File, texto: string) => Promise<ResultadoCompartilhar>,
      copiarLink: boolean,
    ) => {
      if (ocupadoRef.current) return;
      ocupadoRef.current = true;
      setOcupado(true);
      // Copia ainda dentro do toque — alguns WebViews só liberam a área de transferência assim.
      const copiou = copiarLink ? copiar(urlConviteEvento(dados.id)) : Promise.resolve(false);
      try {
        const blob = await (imagemRef.current ?? gerarImagemShareEvento(dados));
        const arquivo = new File([blob], nomeArquivoShareEvento(dados.titulo), {
          type: "image/png",
        });
        const resultado = await acao(arquivo, textoDe(dados));
        const linkCopiado = await copiou;
        if (resultado === "erro") mostrar(TOAST.erro);
        else if (resultado === "desatualizado") mostrar(TOAST.desatualizado);
        else if (resultado === "salvo") {
          mostrar(linkCopiado ? TOAST.salvoComLink : TOAST.salvo);
        } else if (linkCopiado) {
          mostrar(TOAST.linkCopiadoStory);
        }
        if (resultado === "compartilhado" || resultado === "salvo") setAberto(false);
      } catch {
        mostrar(TOAST.erro);
      } finally {
        ocupadoRef.current = false;
        setOcupado(false);
      }
    },
    [dados, mostrar],
  );

  const abrir = useCallback(() => setAberto(true), []);
  const fechar = useCallback(() => setAberto(false), []);

  const compartilhar = useCallback(() => executar(compartilharArquivo, true), [executar]);
  const salvar = useCallback(() => executar(salvarArquivo, true), [executar]);

  const copiarLink = useCallback(async () => {
    const ok = await copiar(urlConviteEvento(dados.id));
    mostrar(ok ? TOAST.linkCopiado : TOAST.erroCopiar);
  }, [dados.id, mostrar]);

  return {
    abrir,
    fechar,
    aberto,
    ocupado,
    previewUrl,
    feedback,
    compartilhar,
    salvar,
    copiarLink,
  };
};
