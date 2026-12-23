"use client";

import { useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { VisualizadorFotos } from "./VisualizadorFotos";

type Props = {
  src: string;
  rotulo: string;
  className: string;
  imgClassName: string;
  /** Capa do topo da tela. */
  prioridade?: boolean;
};

export const BotaoFotoAmpliavel = ({ src, rotulo, className, imgClassName, prioridade }: Props) => {
  const [aberta, setAberta] = useState(false);

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={`Ver foto de ${rotulo} inteira`}
        onClick={() => setAberta(true)}
      >
        <Foto src={src} tamanho="media" prioridade={prioridade} alt="" className={imgClassName} />
      </button>
      {aberta ? (
        <VisualizadorFotos
          fotos={[src]}
          indiceInicial={0}
          rotulo={`Foto de ${rotulo}`}
          onFechar={() => setAberta(false)}
        />
      ) : null}
    </>
  );
};
