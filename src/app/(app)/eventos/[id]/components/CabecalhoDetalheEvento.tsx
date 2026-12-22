"use client";

import { useEffect } from "react";
import { CabecalhoDetalhe } from "@/components/detalhe/CabecalhoDetalhe";
import { FolhaCompartilhar } from "@/components/compartilhar/FolhaCompartilhar";
import { useCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { paramsEvento } from "@/lib/compartilhar/params";
import type { DadosImagemEvento } from "@/lib/evento/imagem-share-evento";
import { TITULO_PAGINA } from "../constants";

type Props = {
  dados: DadosImagemEvento;
  /** SPEC 091 AP11 — logo após criar o evento (`?novo=1`) a folha já abre. */
  abrirAoMontar?: boolean;
};

export const CabecalhoDetalheEvento = ({ dados, abrirAoMontar = false }: Props) => {
  const compartilhar = useCompartilhar(paramsEvento(dados));
  const { abrir, abrirImagem, haImagem } = compartilhar;
  useEffect(() => {
    if (!abrirAoMontar) return;
    // Recém-criado: direto na arte do story quando há capa; senão, na folha.
    if (haImagem) abrirImagem();
    else abrir();
  }, [abrirAoMontar, abrir, abrirImagem, haImagem]);
  return (
    <>
      <CabecalhoDetalhe titulo={TITULO_PAGINA} onCompartilhar={abrir} feedback={null} />
      <FolhaCompartilhar controle={compartilhar} />
    </>
  );
};
