"use client";

import { CabecalhoDetalhe } from "@/components/detalhe/CabecalhoDetalhe";
import type { DadosConviteLocal } from "@/lib/convite-local";
import { TITULO_PAGINA } from "../constants";
import { useCompartilharLocal } from "../hooks/useCompartilharLocal";

type Props = {
  convite: DadosConviteLocal;
  titulo?: string;
};

export const CabecalhoDetalheLocal = ({ convite, titulo = TITULO_PAGINA }: Props) => {
  const { compartilhar, feedback } = useCompartilharLocal(convite);
  return (
    <CabecalhoDetalhe
      titulo={titulo}
      onCompartilhar={() => void compartilhar()}
      feedback={feedback}
    />
  );
};
