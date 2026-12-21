"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { dataDaBandeira } from "./BandeirasToque";
import { MiniaturaBandeira } from "./MiniaturaBandeira";
import styles from "./folha-bandeiras.module.css";

type Props = {
  titulo: string;
  bandeiras: { codigo: string; nome: string; primeiraVezEm?: string }[];
  onFechar: () => void;
};

/** Folha que sobe de baixo com todas as bandeiras (e o nome de cada uma). */
export const FolhaBandeiras = ({ titulo, bandeiras, onFechar }: Props) => {
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setMontado(true);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFechar();
    };
    document.addEventListener("keydown", onEsc);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onEsc);
      document.body.style.overflow = anterior;
    };
  }, [onFechar]);

  if (!montado) return null;
  return createPortal(
    <>
      <button type="button" className={styles.fundo} aria-label="Fechar" onClick={onFechar} />
      <div className={styles.folha} role="dialog" aria-modal="true" aria-label={titulo}>
        <button type="button" className={styles.alca} aria-label="Fechar" onClick={onFechar} />
        <h2 className={styles.titulo}>{titulo}</h2>
        <ul className={styles.grade}>
          {bandeiras.map((b) => (
            <li key={b.codigo} className={styles.item}>
              <MiniaturaBandeira codigo={b.codigo} nome={b.nome} altura={36} />
              <span className={styles.nome}>{b.nome}</span>
              {dataDaBandeira(b.primeiraVezEm) ? (
                <span className={styles.nome}>{dataDaBandeira(b.primeiraVezEm)}</span>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </>,
    document.body,
  );
};
