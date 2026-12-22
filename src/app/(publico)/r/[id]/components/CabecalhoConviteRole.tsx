"use client";

import type { RolePublico } from "@/types/role-publico";
import { CabecalhoDetalhe } from "@/components/detalhe/CabecalhoDetalhe";
import { FolhaCompartilhar } from "@/components/compartilhar/FolhaCompartilhar";
import { useCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { useAuth } from "@/hooks/useAuth";
import { paramsRole } from "@/lib/compartilhar/params";
import { CabecalhoPublico } from "./CabecalhoPublico";

type Props = {
  role: RolePublico;
};

export const CabecalhoConviteRole = ({ role }: Props) => {
  const { firebaseUser, loading } = useAuth();
  const compartilhar = useCompartilhar(
    paramsRole({
      id: role.id,
      titulo: role.titulo,
      dataHoraSaida: role.dataHoraSaida,
      localSaidaEndereco: role.localSaidaEndereco,
      localSaidaNome: role.localSaidaNome,
      saidaOculta: role.saidaOculta,
      fotoCapaUrl: role.fotoCapaUrl,
    }),
  );
  const logado = Boolean(firebaseUser);

  return (
    <>
      {!loading && logado ? (
        <CabecalhoDetalhe titulo={role.titulo} onCompartilhar={compartilhar.abrir} feedback={null} />
      ) : (
        <CabecalhoPublico
          caminhoConvite={`/r/${role.id}`}
          onCompartilhar={compartilhar.abrir}
          feedback={null}
          loading={loading}
        />
      )}
      <FolhaCompartilhar controle={compartilhar} />
    </>
  );
};
