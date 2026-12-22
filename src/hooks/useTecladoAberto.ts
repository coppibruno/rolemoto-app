"use client";

import { useEffect, useState } from "react";

const TIPOS_SEM_TECLADO = new Set([
  "checkbox", "radio", "button", "submit", "reset", "file", "range", "color", "image",
]);

/** Campo que abre o teclado na tela (texto, busca, senha, área de texto). */
export const ehCampoDeTexto = (el: Element | null): boolean => {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") {
    return !TIPOS_SEM_TECLADO.has(((el as HTMLInputElement).type || "text").toLowerCase());
  }
  return (el as HTMLElement).isContentEditable === true;
};

/** Diferença mínima (px) entre a altura máxima vista e a atual para dizer "teclado aberto". */
export const LIMITE_ENCOLHEU_PX = 120;

export const tecladoAberto = (campoFocado: boolean, alturaMaxima: number, alturaAtual: number) =>
  campoFocado && alturaMaxima - alturaAtual > LIMITE_ENCOLHEU_PX;

/** SPEC 091 AP2 — `true` com o teclado aberto, para esconder o menu inferior. */
export const useTecladoAberto = (): boolean => {
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    let maxima = 0;
    const altura = () => window.visualViewport?.height ?? window.innerHeight;
    const atualizar = () => {
      const atual = altura();
      if (!ehCampoDeTexto(document.activeElement) || atual > maxima) maxima = Math.max(maxima, atual);
      setAberto(tecladoAberto(ehCampoDeTexto(document.activeElement), maxima, atual));
    };
    const orientacao = () => {
      maxima = 0;
      atualizar();
    };
    maxima = altura();
    document.addEventListener("focusin", atualizar);
    document.addEventListener("focusout", () => window.setTimeout(atualizar, 50));
    window.visualViewport?.addEventListener("resize", atualizar);
    window.addEventListener("resize", atualizar);
    window.addEventListener("orientationchange", orientacao);
    return () => {
      document.removeEventListener("focusin", atualizar);
      window.visualViewport?.removeEventListener("resize", atualizar);
      window.removeEventListener("resize", atualizar);
      window.removeEventListener("orientationchange", orientacao);
    };
  }, []);

  return aberto;
};
