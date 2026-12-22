"use client";

import type { EventoPublico } from "@/types/evento-publico";
import { CabecalhoDetalhe } from "@/components/detalhe/CabecalhoDetalhe";
import { FolhaCompartilhar } from "@/components/compartilhar/FolhaCompartilhar";
import { useCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { useAuth } from "@/hooks/useAuth";
import { paramsEvento } from "@/lib/compartilhar/params";
import { CabecalhoPublico } from "@/app/(publico)/r/[id]/components/CabecalhoPublico";

type Props = {
  evento: EventoPublico;
};

export const CabecalhoConviteEvento = ({ evento }: Props) => {
  const { firebaseUser, loading } = useAuth();
  const compartilhar = useCompartilhar(
    paramsEvento({
      id: evento.id,
      titulo: evento.titulo,
      dataHoraAbertura: evento.dataHoraAbertura,
      dataHoraEncerramento: evento.dataHoraEncerramento,
      localNome: evento.localNome,
      localEndereco: evento.localEndereco,
      fotoCapaUrl: evento.fotoCapaUrl,
      acesso: evento.acesso,
      cancelada: evento.cancelada,
      oculto: evento.horarioOculto === true,
    }),
  );
  const logado = Boolean(firebaseUser);

  return (
    <>
      {!loading && logado ? (
        <CabecalhoDetalhe titulo={evento.titulo} onCompartilhar={compartilhar.abrir} feedback={null} />
      ) : (
        <CabecalhoPublico
          caminhoConvite={`/e/${evento.id}`}
          onCompartilhar={compartilhar.abrir}
          feedback={null}
          loading={loading}
        />
      )}
      <FolhaCompartilhar controle={compartilhar} />
    </>
  );
};
