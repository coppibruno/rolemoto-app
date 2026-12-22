"use client";

import { useEffect, useRef, useState } from "react";
import { uploadFotoCapaEvento } from "@/lib/storage";
import {
  ERRO_FOTO_GRANDE,
  MAX_FOTO_BYTES,
  TIPOS_FOTO_ACEITOS,
} from "../constants";

/**
 * Flyer do evento. Com `uid`, a imagem sobe para o Storage assim que é
 * escolhida (SPEC 091 AP10): a leitura do flyer usa o endereço dela e o
 * Publicar reaproveita a mesma URL, sem subir de novo.
 */
export const useFotoFlyer = (urlInicial = "", uid?: string) => {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState(urlInicial);
  const [erro, setErro] = useState<string | undefined>();
  const inputRef = useRef<HTMLInputElement>(null);
  const envioRef = useRef<{ arquivo: File; promessa: Promise<string> } | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  /** Sobe o arquivo atual uma única vez e devolve a URL. */
  const subirAgora = (uidEnvio: string | undefined = uid): Promise<string> => {
    if (!arquivo) return Promise.reject(new Error("Sem imagem escolhida"));
    if (!uidEnvio) return Promise.reject(new Error("Sessão expirada"));
    if (envioRef.current?.arquivo === arquivo) return envioRef.current.promessa;
    const promessa = uploadFotoCapaEvento(uidEnvio, arquivo);
    promessa.catch(() => {
      if (envioRef.current?.promessa === promessa) envioRef.current = null;
    });
    envioRef.current = { arquivo, promessa };
    return promessa;
  };

  /** Valida e guarda a imagem. Devolve o arquivo aceito (ou `null`). */
  const aoSelecionarArquivo = (file: File | undefined): File | null => {
    if (!file) return null;

    if (!TIPOS_FOTO_ACEITOS.includes(file.type)) {
      setErro("Formato inválido. Use JPG ou PNG.");
      return null;
    }

    if (file.size > MAX_FOTO_BYTES) {
      setErro(ERRO_FOTO_GRANDE);
      return null;
    }

    setErro(undefined);
    setArquivo(file);
    setPreviewUrl(URL.createObjectURL(file));
    envioRef.current = null;
    return file;
  };

  /** Envio em segundo plano do arquivo recém-escolhido (ignora falha: o Publicar tenta de novo). */
  const subirArquivo = (file: File): Promise<string> => {
    if (!uid) return Promise.reject(new Error("Sessão expirada"));
    const promessa = uploadFotoCapaEvento(uid, file);
    envioRef.current = { arquivo: file, promessa };
    promessa.catch(() => {
      if (envioRef.current?.promessa === promessa) envioRef.current = null;
    });
    return promessa;
  };

  const abrirSeletor = () => {
    inputRef.current?.click();
  };

  const remover = () => {
    setArquivo(null);
    setPreviewUrl("");
    setErro(undefined);
    envioRef.current = null;
    if (inputRef.current) inputRef.current.value = "";
  };

  const enviar = (uidEnvio: string, urlAtual = "") => {
    if (arquivo) {
      if (envioRef.current?.arquivo === arquivo) return envioRef.current.promessa;
      return uploadFotoCapaEvento(uidEnvio, arquivo);
    }
    if (urlAtual) {
      return Promise.resolve(urlAtual);
    }
    return Promise.reject(new Error("Inclua o flyer ou a foto de capa"));
  };

  return {
    arquivo,
    previewUrl,
    erro,
    inputRef,
    aoSelecionarArquivo,
    abrirSeletor,
    remover,
    enviar,
    subirAgora,
    subirArquivo,
  };
};
