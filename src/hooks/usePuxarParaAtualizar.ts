"use client";

import { useEffect, useRef, useState } from "react";

/** Quanto a tela precisa descer (já com a resistência) para valer como "atualizar". */
export const LIMIAR_PUXAR = 64;
const PUXADA_MAXIMA = 110;
const ALTURA_ATUALIZANDO = 52;
const RESISTENCIA = 0.5;
const FOLGA_INICIO = 8;

/**
 * Puxar para atualizar, como no feed do Instagram: com a lista no topo, arrastar
 * para baixo revela o indicador; soltando depois do limiar chama `onAtualizar`.
 * Escuta o contêiner de rolagem do app (`[data-scroll-app]`) e só reage a toques
 * que começam dentro do elemento do `alvoRef`.
 */
export const usePuxarParaAtualizar = (onAtualizar: () => Promise<unknown> | void) => {
  const alvoRef = useRef<HTMLDivElement>(null);
  const [puxada, setPuxada] = useState(0);
  const [arrastando, setArrastando] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const onAtualizarRef = useRef(onAtualizar);
  const atualizandoRef = useRef(false);
  onAtualizarRef.current = onAtualizar;

  useEffect(() => {
    const alvo = alvoRef.current;
    const rolagem = alvo?.closest<HTMLElement>("[data-scroll-app]");
    if (!alvo || !rolagem) return;

    let inicio: { x: number; y: number } | null = null;
    let puxando = false;
    let distancia = 0;

    const bloqueado = () =>
      atualizandoRef.current
      || document.body.dataset.camadaCheia === "1"
      || rolagem.scrollTop > 0;

    const aoTocar = (evento: TouchEvent) => {
      const toque = evento.touches[0];
      if (
        evento.touches.length !== 1
        || !toque
        || !(evento.target instanceof Node)
        || !alvo.contains(evento.target)
        || bloqueado()
      ) {
        inicio = null;
        return;
      }
      inicio = { x: toque.clientX, y: toque.clientY };
      puxando = false;
      distancia = 0;
    };

    const aoMover = (evento: TouchEvent) => {
      const toque = evento.touches[0];
      if (!inicio || !toque) return;
      const dx = toque.clientX - inicio.x;
      const dy = toque.clientY - inicio.y;
      if (!puxando) {
        if (Math.abs(dx) < FOLGA_INICIO && Math.abs(dy) < FOLGA_INICIO) return;
        // Rolando para cima, arrastando um carrossel de lado ou fora do topo: não é com a gente.
        if (dy <= 0 || Math.abs(dx) > dy || bloqueado()) {
          inicio = null;
          return;
        }
        puxando = true;
        setArrastando(true);
      }
      if (evento.cancelable) evento.preventDefault();
      distancia = Math.min(PUXADA_MAXIMA, Math.max(0, dy - FOLGA_INICIO) * RESISTENCIA);
      setPuxada(distancia);
    };

    const aoSoltar = (evento: TouchEvent) => {
      const estavaPuxando = puxando;
      inicio = null;
      puxando = false;
      if (!estavaPuxando) return;
      setArrastando(false);
      if (evento.type === "touchend" && distancia >= LIMIAR_PUXAR) {
        atualizandoRef.current = true;
        setAtualizando(true);
        setPuxada(ALTURA_ATUALIZANDO);
        Promise.resolve()
          .then(() => onAtualizarRef.current())
          .catch(() => undefined)
          .finally(() => {
            atualizandoRef.current = false;
            setAtualizando(false);
            setPuxada(0);
          });
      } else {
        setPuxada(0);
      }
      distancia = 0;
    };

    const ativo = { passive: false } as const;
    rolagem.addEventListener("touchstart", aoTocar, { passive: true });
    rolagem.addEventListener("touchmove", aoMover, ativo);
    rolagem.addEventListener("touchend", aoSoltar);
    rolagem.addEventListener("touchcancel", aoSoltar);
    return () => {
      rolagem.removeEventListener("touchstart", aoTocar);
      rolagem.removeEventListener("touchmove", aoMover);
      rolagem.removeEventListener("touchend", aoSoltar);
      rolagem.removeEventListener("touchcancel", aoSoltar);
    };
  }, []);

  return { alvoRef, puxada, arrastando, atualizando };
};
