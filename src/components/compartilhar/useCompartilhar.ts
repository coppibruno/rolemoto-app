"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  compartilharArquivo,
  compartilharConteudo,
  salvarArquivo,
  type ResultadoCompartilhar,
} from "@/lib/compartilhar";
import { gerarImagemStory, nomeArquivoArteStory } from "@/lib/evento/gerar-imagem-share";
import { registrarMetricaEvento } from "@/lib/metrica-evento";
import {
  AVISO,
  contaCompartilhamento,
  fechaDepoisDe,
  mensagemDoResultado,
} from "@/lib/compartilhar/resultado";
import { temImagem, type ParamsCompartilhar } from "@/lib/compartilhar/tipos";

const TOAST_MS = 4000;

const copiar = async (texto: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
};

const nomeArquivoDe = (p: ParamsCompartilhar): string => {
  if (p.nomeArquivo) return p.nomeArquivo;
  return p.arte ? nomeArquivoArteStory(p.arte) : "compartilhar.png";
};

/**
 * SPEC 094 CP1 — hook único de compartilhar. Três ações em todo lugar:
 * Enviar (menu nativo, depois WhatsApp, por último copiar), Copiar link e
 * Imagem para story (ou, em telemetria/desbravado, Salvar no celular).
 * Um aviso único (toast) e a contagem do AP13 saem daqui.
 */
export const useCompartilhar = (params: ParamsCompartilhar | null) => {
  const { firebaseUser } = useAuth();
  const [aberta, setAberta] = useState(false);
  const [imagemAberta, setImagemAberta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const imagemRef = useRef<Promise<Blob> | null>(null);
  const ocupadoRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const modoConteudo = params?.modoImagem === "conteudo";
  const haImagem = temImagem(params);
  // O canvas de 1080×1920 só é gerado quando a pessoa precisa dele (modal ou prévia da folha).
  const precisaImagem = haImagem && (modoConteudo ? aberta : imagemAberta);
  const chaveImagem = params ? `${params.tipo}:${params.id}:${params.chaveImagem ?? ""}` : "";

  const gerar = useCallback((): Promise<Blob> => {
    const p = paramsRef.current;
    if (!p) return Promise.reject(new Error("sem conteúdo"));
    if (p.gerarImagem) return p.gerarImagem();
    if (p.arte) return gerarImagemStory(p.arte);
    return Promise.reject(new Error("sem imagem"));
  }, []);

  useEffect(() => {
    if (!precisaImagem) return;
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
      imagemRef.current = null;
      setPreviewUrl(null);
      if (url) URL.revokeObjectURL(url);
    };
  }, [precisaImagem, chaveImagem, gerar]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const avisar = useCallback((mensagem: string) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setFeedback(mensagem);
    timerRef.current = window.setTimeout(() => setFeedback(null), TOAST_MS);
  }, []);

  /** AP13: conta uma vez, quando o envio conclui (compartilhado ou salvo). */
  const contar = useCallback(
    (resultado: ResultadoCompartilhar) => {
      const eventoId = paramsRef.current?.eventoId;
      if (eventoId && contaCompartilhamento(resultado)) {
        registrarMetricaEvento(eventoId, "compartilhou", Boolean(firebaseUser));
      }
    },
    [firebaseUser],
  );

  const abrir = useCallback(() => {
    if (paramsRef.current) setAberta(true);
  }, []);
  const fechar = useCallback(() => {
    setAberta(false);
    setImagemAberta(false);
  }, []);

  const copiarLink = useCallback(async () => {
    const p = paramsRef.current;
    if (!p) return;
    const ok = await copiar(p.url);
    avisar(ok ? AVISO.linkCopiado : AVISO.erroCopiar);
    if (ok) setAberta(false);
  }, [avisar]);

  const executarImagem = useCallback(
    async (acao: (arquivo: File, texto: string) => Promise<ResultadoCompartilhar>, comLink: boolean) => {
      const p = paramsRef.current;
      if (!p || ocupadoRef.current) return;
      ocupadoRef.current = true;
      setOcupado(true);
      // Copia ainda dentro do toque — alguns WebViews só liberam a área de transferência assim.
      const copiou = comLink ? copiar(p.url) : Promise.resolve(false);
      try {
        const blob = await (imagemRef.current ?? gerar()).catch(() => gerar());
        const arquivo = new File([blob], nomeArquivoDe(p), { type: "image/png" });
        const resultado = await acao(arquivo, p.texto);
        const linkCopiado = await copiou;
        const mensagem = mensagemDoResultado(resultado, { linkCopiado });
        if (mensagem) avisar(mensagem);
        else if (linkCopiado) avisar(AVISO.linkCopiadoStory);
        contar(resultado);
        if (fechaDepoisDe(resultado)) {
          setImagemAberta(false);
          setAberta(false);
        }
      } catch {
        avisar(AVISO.erro);
      } finally {
        ocupadoRef.current = false;
        setOcupado(false);
      }
    },
    [avisar, contar, gerar],
  );

  const enviar = useCallback(async () => {
    const p = paramsRef.current;
    if (!p || ocupadoRef.current) return;
    if (p.modoImagem === "conteudo" && temImagem(p)) {
      await executarImagem(compartilharArquivo, false);
      return;
    }
    ocupadoRef.current = true;
    setOcupado(true);
    try {
      const resultado = await compartilharConteudo(
        { title: p.titulo, text: p.texto, url: p.url },
        { whatsappAntes: true },
      );
      const mensagem = mensagemDoResultado(resultado);
      if (mensagem) avisar(mensagem);
      contar(resultado);
      if (fechaDepoisDe(resultado)) setAberta(false);
    } catch {
      avisar(AVISO.erro);
    } finally {
      ocupadoRef.current = false;
      setOcupado(false);
    }
  }, [avisar, contar, executarImagem]);

  /** "Imagem para story": fecha a folha e abre a prévia da arte. */
  const abrirImagem = useCallback(() => {
    setAberta(false);
    setImagemAberta(true);
  }, []);
  const fecharImagem = useCallback(() => setImagemAberta(false), []);

  const compartilharImagem = useCallback(() => executarImagem(compartilharArquivo, true), [executarImagem]);
  const salvarImagem = useCallback(() => executarImagem(salvarArquivo, true), [executarImagem]);
  /** CP7: salva a imagem na galeria sem copiar link. */
  const salvarNoCelular = useCallback(() => executarImagem(salvarArquivo, false), [executarImagem]);

  return {
    params,
    aberta,
    imagemAberta,
    ocupado,
    previewUrl,
    feedback,
    haImagem,
    modoConteudo,
    abrir,
    fechar,
    enviar,
    copiarLink,
    abrirImagem,
    fecharImagem,
    compartilharImagem,
    salvarImagem,
    salvarNoCelular,
    avisar,
  };
};

export type ControleCompartilhar = ReturnType<typeof useCompartilhar>;
