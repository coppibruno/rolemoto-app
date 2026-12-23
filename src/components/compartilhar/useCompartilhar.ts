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
import { medindo, medir } from "@/lib/medir";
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

type ImagemPronta = { chave: string; promessa: Promise<Blob>; semCapa: boolean };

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
  const [erroImagem, setErroImagem] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const imagemRef = useRef<ImagemPronta | null>(null);
  /** Toque que pediu a prévia, para medir quanto a pessoa esperou (PF10). */
  const pedidoRef = useRef<number | null>(null);
  const ocupadoRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const modoConteudo = params?.modoImagem === "conteudo";
  const haImagem = temImagem(params);
  // SPEC 095 PF8: a arte começa a ser feita ao abrir a folha, sem esperar o toque na imagem.
  const precisaImagem = haImagem && (aberta || imagemAberta);
  // A arte entra na chave: enquanto os dados não mudam, a imagem pronta serve.
  const chaveImagem = params
    ? `${params.tipo}:${params.id}:${params.chaveImagem ?? ""}:${params.arte ? JSON.stringify(params.arte) : ""}`
    : "";

  /** Devolve a imagem pronta (ou em preparo) desta chave; se falhou, ficou sem capa ou mudou, refaz. */
  const preparar = useCallback((chave: string): Promise<Blob> => {
    const pronta = imagemRef.current;
    if (pronta?.chave === chave && !pronta.semCapa) return pronta.promessa;
    const p = paramsRef.current;
    if (!p) return Promise.reject(new Error("sem conteúdo"));
    const nova: ImagemPronta = { chave, semCapa: false, promessa: Promise.reject(new Error("sem imagem")) };
    nova.promessa.catch(() => undefined);
    if (p.gerarImagem) nova.promessa = p.gerarImagem();
    else if (p.arte) nova.promessa = gerarImagemStory(p.arte, () => (nova.semCapa = true));
    imagemRef.current = nova;
    nova.promessa.catch(() => {
      if (imagemRef.current === nova) imagemRef.current = null;
    });
    return nova.promessa;
  }, []);

  useEffect(() => {
    if (!precisaImagem) return;
    let ativo = true;
    let url: string | null = null;
    setErroImagem(false);
    preparar(chaveImagem)
      .then((blob) => {
        if (!ativo) return;
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      })
      .catch(() => ativo && setErroImagem(true));
    return () => {
      ativo = false;
      // Telemetria e "Onde já rodei" seguem gerando a cada abertura.
      if (modoConteudo) imagemRef.current = null;
      setPreviewUrl(null);
      if (url) URL.revokeObjectURL(url);
    };
  }, [precisaImagem, chaveImagem, tentativa, modoConteudo, preparar]);

  const esperandoPrevia = modoConteudo ? aberta : imagemAberta;
  useEffect(() => {
    if (!esperandoPrevia || !haImagem) {
      pedidoRef.current = null;
      return;
    }
    pedidoRef.current ??= performance.now();
    if (!previewUrl) return;
    if (pedidoRef.current > 0) medir("previa_compartilhar", performance.now() - pedidoRef.current, params?.tipo);
    pedidoRef.current = -1;
  }, [esperandoPrevia, haImagem, previewUrl, params?.tipo]);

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
        const blob = await preparar(chaveImagem).catch(() => preparar(chaveImagem));
        const arquivo = new File([blob], nomeArquivoDe(p), { type: "image/png" });
        const envio = acao(arquivo, p.texto);
        const resultado = await (p.tipo === "desbravado" ? medindo("onde_ja_rodei", "envio", envio) : envio);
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
    [avisar, chaveImagem, contar, preparar],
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
    if (!imagemRef.current || imagemRef.current.semCapa) setTentativa((n) => n + 1);
    setAberta(false);
    setImagemAberta(true);
  }, []);
  const tentarImagem = useCallback(() => setTentativa((n) => n + 1), []);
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
    erroImagem,
    tentarImagem,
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
