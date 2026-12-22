"use client";

import { ROTULO_TIPO, type ParamsCompartilhar } from "@/lib/compartilhar/tipos";
import feed from "@/app/(app)/feed/feed.module.css";
import { FolhaCompartilhar } from "./FolhaCompartilhar";
import { useCompartilhar } from "./useCompartilhar";

type Props = {
  params: ParamsCompartilhar;
};

/**
 * SPEC 094 CP2 — o botão único de compartilhar: ícone `share` no canto do card,
 * mesma área de toque e mesmo rótulo ("Compartilhar {tipo}"). Abre a folha do CP1.
 */
export const BotaoCompartilhar = ({ params }: Props) => {
  const controle = useCompartilhar(params);
  return (
    <>
      <div className={feed.wrapCompartilhar}>
        <button
          type="button"
          className={feed.botaoCompartilhar}
          onClick={(evento) => {
            evento.preventDefault();
            evento.stopPropagation();
            controle.abrir();
          }}
          aria-label={`Compartilhar ${ROTULO_TIPO[params.tipo]}`}
        >
          <span className="material-symbols-outlined" aria-hidden>
            share
          </span>
        </button>
      </div>
      <FolhaCompartilhar controle={controle} />
    </>
  );
};
