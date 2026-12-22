"use client";

import { useEffect, useRef, type RefObject } from "react";

/** Chama `aoChegar` quando o elemento fica a menos de `margem` px da área visível. */
export const usePertoDaTela = <T extends HTMLElement>(
  containerRef: RefObject<HTMLElement | null>,
  ativo: boolean,
  aoChegar: () => void,
  margem = 900,
) => {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!ativo || !el) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((entrada) => entrada.isIntersecting)) aoChegar();
      },
      { root: containerRef.current, rootMargin: `${margem}px 0px` },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, [ativo, aoChegar, containerRef, margem]);

  return ref;
};
