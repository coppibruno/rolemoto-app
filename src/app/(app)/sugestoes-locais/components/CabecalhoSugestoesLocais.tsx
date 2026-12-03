"use client";

import Link from "next/link";
import styles from "../sugestoes-locais.module.css";

type Props = {
  hrefVoltar?: string;
};

export const CabecalhoSugestoesLocais = ({ hrefVoltar = "/locais" }: Props) => {
  return (
    <header className={styles.cabecalho}>
      <div className={styles.cabecalhoInner}>
        <Link href={hrefVoltar} className={styles.botaoVoltar} aria-label="Voltar">
          <span className="material-symbols-outlined">arrow_back</span>
        </Link>
        <h1 className={styles.tituloPagina}>Sugestões</h1>
      </div>
    </header>
  );
};
