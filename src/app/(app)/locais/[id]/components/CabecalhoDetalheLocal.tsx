"use client";

import { FolhaCompartilhar } from "@/components/compartilhar/FolhaCompartilhar";
import { useCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { CabecalhoDetalhe } from "@/components/detalhe/CabecalhoDetalhe";
import { paramsLocal, type DadosCompartilharLocal } from "@/lib/compartilhar/params";
import { TITULO_PAGINA } from "../constants";

type Props = {
  convite: DadosCompartilharLocal;
  titulo?: string;
  /** SPEC 094 CP4: serviço compartilha com a mesma folha (emoji 🛠️). */
  servico?: boolean;
};

export const CabecalhoDetalheLocal = ({
  convite,
  titulo = TITULO_PAGINA,
  servico = false,
}: Props) => {
  const compartilhar = useCompartilhar(paramsLocal(convite, servico));
  return (
    <>
      <CabecalhoDetalhe titulo={titulo} onCompartilhar={compartilhar.abrir} feedback={null} />
      <FolhaCompartilhar controle={compartilhar} />
    </>
  );
};
