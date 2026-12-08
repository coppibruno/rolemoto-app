"use client";

import { useRef, useState } from "react";
import {
  cameraStoryDisponivel,
  capturarFotoStory,
  foiCancelamentoCaptura,
} from "@/lib/capturar-foto-story";
import { prepararFotoStory } from "@/lib/preparar-foto-story";
import { pedirCamera } from "./useCameraAoVivo";
import { ERRO_FOTO_GRANDE, MAX_FOTO_BYTES, TIPOS_FOTO_ACEITOS } from "@/lib/storage";

export const useCapturaFoto = (aoFoto: (arquivo: File) => void) => {
  const inputGaleriaRef = useRef<HTMLInputElement>(null);
  const inputSistemaRef = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [cameraAberta, setCameraAberta] = useState(false);
  const [pedidoInicial, setPedidoInicial] = useState<Promise<MediaStream> | null>(null);
  const [preparando, setPreparando] = useState(false);
  /** Quantas fotos escolhidas ainda estão sendo preparadas (para mostrar o lugar delas). */
  const [pendentes, setPendentes] = useState(0);

  /** Converte/valida; devolve o arquivo pronto ou a mensagem de erro. */
  const preparar = async (arquivo: File): Promise<File | string> => {
    try {
      const pronta = await prepararFotoStory(arquivo);
      if (!TIPOS_FOTO_ACEITOS.includes(pronta.type)) return "Use uma foto JPEG ou PNG.";
      if (pronta.size > MAX_FOTO_BYTES) return ERRO_FOTO_GRANDE;
      return pronta;
    } catch {
      return "Não foi possível preparar a foto.";
    }
  };

  const receber = (arquivo: File | undefined) => {
    if (!arquivo) return;
    receberVarios([arquivo]);
  };

  /**
   * Várias da galeria (post em carrossel): prepara uma a uma, na ordem escolhida.
   * As que falham ficam de fora e a última mensagem de erro aparece.
   */
  const receberVarios = (arquivos: File[]) => {
    if (arquivos.length === 0) return;
    setPreparando(true);
    setPendentes(arquivos.length);
    setErro(null);
    void (async () => {
      let ultimoErro: string | null = null;
      for (const arquivo of arquivos) {
        const resultado = await preparar(arquivo);
        if (typeof resultado === "string") ultimoErro = resultado;
        else aoFoto(resultado);
        setPendentes((n) => Math.max(0, n - 1));
      }
      setCameraAberta(false);
      setErro(ultimoErro);
      setPendentes(0);
      setPreparando(false);
    })();
  };

  const abrirSistema = () => {
    setCameraAberta(false);
    if (!cameraStoryDisponivel()) {
      inputSistemaRef.current?.click();
      return;
    }
    void (async () => {
      try {
        receber(await capturarFotoStory());
      } catch (erroCaptura) {
        if (foiCancelamentoCaptura(erroCaptura)) return;
        setErro("Não foi possível abrir a câmera.");
      }
    })();
  };

  const abrir = () => {
    setErro(null);
    setPedidoInicial(pedirCamera(false));
    setCameraAberta(true);
  };

  return {
    inputGaleriaRef,
    inputSistemaRef,
    erro,
    cameraAberta,
    pedidoInicial,
    preparando,
    pendentes,
    abrir,
    fecharCamera: () => setCameraAberta(false),
    receber,
    receberVarios,
    abrirGaleria: () => inputGaleriaRef.current?.click(),
    abrirSistema,
  };
};

export type CapturaFoto = ReturnType<typeof useCapturaFoto>;
