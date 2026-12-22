"use client";

import { useCallback, useState, type RefObject } from "react";
import { usePertoDaTela } from "../hooks/usePertoDaTela";
import { ConteudoPostFoto } from "./ConteudoPostFoto";
import styles from "../post-foto.module.css";

type Props = {
  postId: string;
  /** Foto que a pessoa abriu: carrega na hora. */
  aberta: boolean;
  abrirComentarios: boolean;
  containerRef: RefObject<HTMLElement | null>;
  onApagado: (postId: string) => void;
};

/** Uma foto da sequência; só busca os dados quando chega perto da tela. */
export const ItemPostFoto = ({
  postId,
  aberta,
  abrirComentarios,
  containerRef,
  onApagado,
}: Props) => {
  const [visivel, setVisivel] = useState(aberta);
  const mostrar = useCallback(() => setVisivel(true), []);
  const ref = usePertoDaTela<HTMLElement>(containerRef, !visivel, mostrar);

  return (
    <article ref={ref} className={styles.item} data-foto-item={postId}>
      {visivel ? (
        <ConteudoPostFoto
          postId={postId}
          abrirComentarios={abrirComentarios}
          onApagado={onApagado}
        />
      ) : (
        <div className={styles.itemEsqueleto} aria-hidden />
      )}
    </article>
  );
};
