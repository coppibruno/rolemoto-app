"use client";

import type { CapturaFoto } from "../hooks/useCapturaFoto";
import { CameraStory } from "./CameraStory";

type Props = {
  captura: CapturaFoto;
  /** Galeria com seleção de várias fotos (post em carrossel). */
  multiplo?: boolean;
};

export const EntradaFotoStory = ({ captura, multiplo = false }: Props) => (
  <>
    <input
      ref={captura.inputGaleriaRef}
      hidden
      type="file"
      accept="image/jpeg,image/png"
      multiple={multiplo}
      onChange={(evento) => {
        captura.receberVarios(Array.from(evento.target.files ?? []));
        evento.target.value = "";
      }}
    />
    <input
      ref={captura.inputSistemaRef}
      hidden
      type="file"
      // Exatamente `image/*`: com outro valor o WebView do Android ignora o `capture` e abre a galeria.
      accept="image/*"
      capture="environment"
      onChange={(evento) => {
        captura.receber(evento.target.files?.[0]);
        evento.target.value = "";
      }}
    />
    {captura.cameraAberta && captura.pedidoInicial ? (
      <CameraStory
        pedidoInicial={captura.pedidoInicial}
        preparando={captura.preparando}
        onFechar={captura.fecharCamera}
        onFoto={captura.receber}
        onGaleria={captura.abrirGaleria}
        onSistema={captura.abrirSistema}
      />
    ) : null}
  </>
);
