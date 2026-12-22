"use client";

import { FolhaCompartilhar } from "@/components/compartilhar/FolhaCompartilhar";
import { useCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { CabecalhoDetalhe } from "@/components/detalhe/CabecalhoDetalhe";
import { useAuth } from "@/hooks/useAuth";
import { paramsLocal, type DadosCompartilharLocal } from "@/lib/compartilhar/params";
import { CabecalhoPublico } from "@/app/(publico)/r/[id]/components/CabecalhoPublico";

type Props = {
  convite: DadosCompartilharLocal;
  /** SPEC 094 CP4: a página pública do local também serve ao serviço. */
  servico?: boolean;
};

export const CabecalhoConviteLocal = ({ convite, servico = false }: Props) => {
  const { firebaseUser, loading } = useAuth();
  const compartilhar = useCompartilhar(paramsLocal(convite, servico));

  return (
    <>
      {!loading && firebaseUser ? (
        <CabecalhoDetalhe titulo={convite.nome} onCompartilhar={compartilhar.abrir} feedback={null} />
      ) : (
        <CabecalhoPublico
          caminhoConvite={`/l/${convite.id}`}
          onCompartilhar={compartilhar.abrir}
          feedback={null}
          loading={loading}
        />
      )}
      <FolhaCompartilhar controle={compartilhar} />
    </>
  );
};
