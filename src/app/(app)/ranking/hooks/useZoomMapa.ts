"use client";

import { useRef, useState, type PointerEvent } from "react";
import { limitarVisao, zoomEm, type Visao } from "@/lib/desbravado/visao-mapa";

const PASSO_BOTAO = 1.6;

type Ponto = { x: number; y: number };

/** Zoom com dois dedos, arrastar e botões. `visao` é a janela (viewBox) atual. */
export const useZoomMapa = (inicial: Visao, total: Visao, proporcao: number) => {
  const [escolhida, setEscolhida] = useState<Visao | null>(null);
  const dedos = useRef(new Map<number, Ponto>());
  const visao = limitarVisao(escolhida ?? inicial, total, inicial, proporcao);

  const vendoTudo = visao.w >= total.w * 0.999;
  /** Fora do enquadramento inicial o dedo arrasta o mapa; nele, rola a página. */
  const mexido = escolhida !== null && !vendoTudo;

  const mudar = (calcular: (v: Visao) => Visao) =>
    setEscolhida((v) =>
      limitarVisao(calcular(limitarVisao(v ?? inicial, total, inicial, proporcao)), total, inicial, proporcao),
    );

  const aoDescer = (e: PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const aoMover = (e: PointerEvent<SVGSVGElement>) => {
    const anterior = dedos.current.get(e.pointerId);
    if (!anterior) return;
    const atual = { x: e.clientX, y: e.clientY };
    const outro = [...dedos.current].find(([id]) => id !== e.pointerId)?.[1];
    dedos.current.set(e.pointerId, atual);
    // Sem zoom, um dedo só está rolando a página: o mapa não pode andar junto.
    if (e.pointerType === "touch" && !outro && !mexido) return;
    const area = e.currentTarget.getBoundingClientRect();
    // Com dois dedos, o meio entre eles anda metade do que este dedo andou.
    const peso = outro ? 0.5 : 1;
    const dx = ((atual.x - anterior.x) * peso) / area.width;
    const dy = ((atual.y - anterior.y) * peso) / area.height;
    const distancia = (a: Ponto, b: Ponto) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    const fator = outro ? distancia(anterior, outro) / distancia(atual, outro) : 1;
    const meio = outro ? { x: (atual.x + outro.x) / 2, y: (atual.y + outro.y) / 2 } : atual;
    mudar((v) =>
      zoomEm(
        { ...v, x: v.x - dx * v.w, y: v.y - dy * v.w * proporcao },
        fator,
        (meio.x - area.left) / area.width,
        (meio.y - area.top) / area.height,
        proporcao,
      ),
    );
  };

  const aoSoltar = (e: PointerEvent<SVGSVGElement>) => {
    dedos.current.delete(e.pointerId);
  };

  return {
    visao,
    vendoTudo,
    noMaximo: limitarVisao({ ...visao, w: 0 }, total, inicial, proporcao).w >= visao.w * 0.999,
    mexido,
    aproximar: () => mudar((v) => zoomEm(v, 1 / PASSO_BOTAO, 0.5, 0.5, proporcao)),
    afastar: () => mudar((v) => zoomEm(v, PASSO_BOTAO, 0.5, 0.5, proporcao)),
    alternarTudo: () => setEscolhida(vendoTudo ? null : total),
    gestos: {
      onPointerDown: aoDescer,
      onPointerMove: aoMover,
      onPointerUp: aoSoltar,
      onPointerCancel: aoSoltar,
    },
  };
};
