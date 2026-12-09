"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { StoryPublica } from "@/types/story-local";
import { destinoConteudoStory } from "@/types/story-local";
import { CardConteudoStory } from "./CardConteudoStory";
import styles from "./player-stories.module.css";

type Props = {
  story: StoryPublica;
  onPronta: (storyId: string) => void;
  onSegurar: (evento: ReactPointerEvent<HTMLDivElement>) => void;
  onMover: (evento: ReactPointerEvent<HTMLDivElement>) => void;
  onSoltar: (evento: ReactPointerEvent<HTMLDivElement>) => void;
  onCancelar: () => void;
  deslocamento: number;
  arrastando: boolean;
  onDestino: (href: string) => void;
};

/** SPEC 081 — palco do card ao vivo (rolê, evento, telemetria). Sem imagem para carregar. */
export const PalcoCardStory = ({
  story,
  onPronta,
  onSegurar,
  onMover,
  onSoltar,
  onCancelar,
  deslocamento,
  arrastando,
  onDestino,
}: Props) => {
  const palcoRef = useRef<HTMLDivElement>(null);
  const conteudo = story.conteudo;

  useLayoutEffect(() => {
    onPronta(story.id);
  }, [onPronta, story.id]);

  useEffect(() => {
    const palco = palcoRef.current;
    if (!palco) return;
    const interativo = (alvo: EventTarget | null) =>
      alvo instanceof Element && Boolean(alvo.closest("button, a"));
    const segurarToque = (evento: TouchEvent) => {
      if (interativo(evento.target)) return;
      if (evento.cancelable) evento.preventDefault();
    };
    palco.addEventListener("touchstart", segurarToque, { passive: false });
    return () => palco.removeEventListener("touchstart", segurarToque);
  }, []);

  if (!conteudo) return null;
  const destino = destinoConteudoStory(conteudo);

  return (
    <div
      ref={palcoRef}
      className={arrastando ? `${styles.palco} ${styles.palcoArrastando}` : styles.palco}
      style={{ transform: `translate3d(${deslocamento}px, 0, 0)` }}
      onPointerDown={onSegurar}
      onPointerMove={onMover}
      onPointerUp={onSoltar}
      onPointerCancel={onCancelar}
    >
      <CardConteudoStory conteudo={conteudo} />
      <button
        type="button"
        className={styles.verPublicacao}
        aria-label={destino.rotulo}
        onPointerDown={(evento) => evento.stopPropagation()}
        onPointerUp={(evento) => evento.stopPropagation()}
        onClick={(evento) => {
          evento.stopPropagation();
          onDestino(destino.href);
        }}
      >
        <span className="material-symbols-outlined" aria-hidden>
          arrow_forward
        </span>
        {destino.rotulo}
      </button>
    </div>
  );
};
