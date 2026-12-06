"use client";

import { CabecalhoDetalhe } from "@/components/detalhe/CabecalhoDetalhe";
import { ModalCompartilharImagem } from "@/components/compartilhar-imagem/ModalCompartilharImagem";
import type { DadosImagemEvento } from "@/lib/evento/imagem-share-evento";
import {
  DICA_LINK_STORY,
  MODAL_COMPARTILHAR_EVENTO,
  ROTULO_COPIAR_LINK,
  TITULO_PAGINA,
} from "../constants";
import { useCompartilharImagemEvento } from "../hooks/useCompartilharImagemEvento";

type Props = {
  dados: DadosImagemEvento;
};

export const CabecalhoDetalheEvento = ({ dados }: Props) => {
  const share = useCompartilharImagemEvento(dados);
  return (
    <>
      <CabecalhoDetalhe
        titulo={TITULO_PAGINA}
        onCompartilhar={share.abrir}
        feedback={share.feedback}
      />
      {share.aberto ? (
        <ModalCompartilharImagem
          textos={MODAL_COMPARTILHAR_EVENTO}
          previewUrl={share.previewUrl}
          ocupado={share.ocupado}
          dica={DICA_LINK_STORY}
          onCompartilhar={() => void share.compartilhar()}
          onSalvar={() => void share.salvar()}
          onFechar={share.fechar}
          acaoExtra={{
            rotulo: ROTULO_COPIAR_LINK,
            icone: "link",
            onClick: () => void share.copiarLink(),
          }}
        />
      ) : null}
    </>
  );
};
