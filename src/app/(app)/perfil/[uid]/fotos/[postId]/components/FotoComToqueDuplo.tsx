"use client";

import { useEffect, useRef, useState } from "react";
import { CarrosselFotos } from "@/app/(app)/components/CarrosselFotos";
import { DURACAO_CORACAO_MS } from "@/app/(app)/inicio/constants";
import styles from "../post-foto.module.css";

const JANELA_MS = 300;

type Props = {
  fotos: string[];
  legenda: string;
  onCurtirDuplo: () => void;
  /** Imagem do carrossel na tela (vai para o story). */
  onIndice?: (indice: number) => void;
};

export const FotoComToqueDuplo = ({ fotos, legenda, onCurtirDuplo, onIndice }: Props) => {
  const [flash, setFlash] = useState(false);
  const ultimoRef = useRef(0);

  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(false), DURACAO_CORACAO_MS);
    return () => window.clearTimeout(t);
  }, [flash]);

  const aoToque = () => {
    const agora = Date.now();
    if (agora - ultimoRef.current < JANELA_MS) {
      ultimoRef.current = 0;
      window.getSelection()?.removeAllRanges();
      setFlash(true);
      onCurtirDuplo();
      return;
    }
    ultimoRef.current = agora;
  };

  const coracao = flash ? (
    <span className={styles.coracaoFlash} aria-hidden>
      <span className="material-symbols-outlined">favorite</span>
    </span>
  ) : null;

  if (fotos.length <= 1) {
    return (
      <button type="button" className={styles.fotoBotao} aria-label="Foto" onClick={aoToque}>
        <img src={fotos[0]} alt={legenda || "Foto"} className={styles.foto} />
        {coracao}
      </button>
    );
  }

  // div (não button): o carrossel tem setas, e button não aninha button.
  return (
    <div className={styles.fotoBotao} aria-label="Fotos" onClick={aoToque}>
      <CarrosselFotos
        fotos={fotos}
        alt={legenda || "Foto"}
        ajuste="contain"
        className={styles.carrossel}
        onIndice={onIndice}
      >
        {coracao}
      </CarrosselFotos>
    </div>
  );
};
