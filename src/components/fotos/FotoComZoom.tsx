"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Foto } from "./Foto";
import styles from "./visualizador-fotos.module.css";

const ZOOM_MAX = 5;
const ZOOM_DUPLO_TOQUE = 2.5;
const TOLERANCIA_TOQUE_PX = 10;
const JANELA_DUPLO_TOQUE_MS = 300;

type Ponto = { x: number; y: number };
type Vista = { escala: number; x: number; y: number };

const VISTA_INICIAL: Vista = { escala: 1, x: 0, y: 0 };

type Props = {
  src: string;
  alt: string;
  /** Slide visível; ao sair da tela o zoom volta a 100%. */
  ativo: boolean;
  onZoomChange: (ampliada: boolean) => void;
};

const distancia = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);

export const FotoComZoom = ({ src, alt, ativo, onZoomChange }: Props) => {
  const areaRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [vista, setVista] = useState<Vista>(VISTA_INICIAL);
  const vistaRef = useRef(vista);
  const ponteiros = useRef(new Map<number, Ponto>());
  const gesto = useRef<{ dist: number; escala: number } | null>(null);
  const ultimoToque = useRef<{ t: number; x: number; y: number } | null>(null);
  const moveu = useRef(false);

  const aplicar = useCallback(
    (proxima: Vista) => {
      const area = areaRef.current;
      const img = imgRef.current;
      let { escala, x, y } = proxima;
      escala = Math.min(Math.max(escala, 1), ZOOM_MAX);
      if (area && img && escala > 1) {
        const limiteX = Math.max(0, (img.offsetWidth * escala - area.clientWidth) / 2);
        const limiteY = Math.max(0, (img.offsetHeight * escala - area.clientHeight) / 2);
        x = Math.min(Math.max(x, -limiteX), limiteX);
        y = Math.min(Math.max(y, -limiteY), limiteY);
      } else {
        x = 0;
        y = 0;
        escala = 1;
      }
      const final = { escala, x, y };
      const eraAmpliada = vistaRef.current.escala > 1;
      vistaRef.current = final;
      setVista(final);
      if (eraAmpliada !== escala > 1) onZoomChange(escala > 1);
    },
    [onZoomChange],
  );

  /** Zoom para `escala`, mantendo o ponto `foco` (relativo ao centro da área) parado. */
  const zoomEm = useCallback(
    (escala: number, foco: Ponto) => {
      const atual = vistaRef.current;
      const nova = Math.min(Math.max(escala, 1), ZOOM_MAX);
      const razao = nova / atual.escala;
      aplicar({
        escala: nova,
        x: foco.x - (foco.x - atual.x) * razao,
        y: foco.y - (foco.y - atual.y) * razao,
      });
    },
    [aplicar],
  );

  const relativoAoCentro = (clientX: number, clientY: number): Ponto => {
    const caixa = areaRef.current?.getBoundingClientRect();
    if (!caixa) return { x: 0, y: 0 };
    return {
      x: clientX - (caixa.left + caixa.width / 2),
      y: clientY - (caixa.top + caixa.height / 2),
    };
  };

  useEffect(() => {
    if (!ativo && vistaRef.current.escala > 1) aplicar(VISTA_INICIAL);
  }, [ativo, aplicar]);

  // Roda do mouse / pinça do trackpad (ctrl+roda): precisa de listener não passivo.
  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const aoRodar = (evento: WheelEvent) => {
      evento.preventDefault();
      const passo = Math.exp(-evento.deltaY * (evento.ctrlKey ? 0.01 : 0.002));
      zoomEm(vistaRef.current.escala * passo, relativoAoCentro(evento.clientX, evento.clientY));
    };
    area.addEventListener("wheel", aoRodar, { passive: false });
    return () => area.removeEventListener("wheel", aoRodar);
  }, [zoomEm]);

  const aoPressionar = (evento: React.PointerEvent<HTMLDivElement>) => {
    evento.currentTarget.setPointerCapture(evento.pointerId);
    ponteiros.current.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
    moveu.current = false;
    if (ponteiros.current.size === 2) {
      const [a, b] = [...ponteiros.current.values()];
      gesto.current = { dist: distancia(a, b), escala: vistaRef.current.escala };
    }
  };

  const aoMover = (evento: React.PointerEvent<HTMLDivElement>) => {
    const anterior = ponteiros.current.get(evento.pointerId);
    if (!anterior) return;
    const atual = { x: evento.clientX, y: evento.clientY };
    ponteiros.current.set(evento.pointerId, atual);

    if (ponteiros.current.size >= 2 && gesto.current) {
      const [a, b] = [...ponteiros.current.values()];
      const meio = relativoAoCentro((a.x + b.x) / 2, (a.y + b.y) / 2);
      moveu.current = true;
      zoomEm(gesto.current.escala * (distancia(a, b) / gesto.current.dist), meio);
      return;
    }
    const dx = atual.x - anterior.x;
    const dy = atual.y - anterior.y;
    if (Math.hypot(dx, dy) > 0) moveu.current = moveu.current || Math.hypot(dx, dy) > 2;
    if (vistaRef.current.escala > 1) {
      aplicar({
        escala: vistaRef.current.escala,
        x: vistaRef.current.x + dx,
        y: vistaRef.current.y + dy,
      });
    }
  };

  const aoSoltar = (evento: React.PointerEvent<HTMLDivElement>) => {
    const tinha = ponteiros.current.delete(evento.pointerId);
    if (ponteiros.current.size < 2) gesto.current = null;
    if (!tinha || evento.type === "pointercancel") return;

    // Toque curto sem arrastar: dois seguidos alternam entre 100% e zoom.
    if (moveu.current || ponteiros.current.size > 0) {
      ultimoToque.current = null;
      return;
    }
    const agora = Date.now();
    const anterior = ultimoToque.current;
    if (
      anterior &&
      agora - anterior.t < JANELA_DUPLO_TOQUE_MS &&
      Math.hypot(evento.clientX - anterior.x, evento.clientY - anterior.y) < TOLERANCIA_TOQUE_PX * 3
    ) {
      ultimoToque.current = null;
      if (vistaRef.current.escala > 1) aplicar(VISTA_INICIAL);
      else zoomEm(ZOOM_DUPLO_TOQUE, relativoAoCentro(evento.clientX, evento.clientY));
      return;
    }
    ultimoToque.current = { t: agora, x: evento.clientX, y: evento.clientY };
  };

  const ampliada = vista.escala > 1;

  return (
    <div
      ref={areaRef}
      className={`${styles.areaZoom} ${ampliada ? styles.areaZoomAtiva : ""}`}
      onPointerDown={aoPressionar}
      onPointerMove={aoMover}
      onPointerUp={aoSoltar}
      onPointerCancel={aoSoltar}
    >
      <Foto
        imgRef={imgRef}
        src={src}
        tamanho="original"
        prioridade={ativo}
        alt={alt}
        className={styles.foto}
        draggable={false}
        style={{
          transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.escala})`,
          transition: gesto.current || ponteiros.current.size > 0 ? "none" : undefined,
        }}
      />
    </div>
  );
};
