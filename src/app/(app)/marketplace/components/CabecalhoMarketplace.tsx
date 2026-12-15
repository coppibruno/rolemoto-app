"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import styles from "../marketplace.module.css";

type Props = {
  titulo: ReactNode;
  hrefVoltar: string;
  acoes?: ReactNode;
};

export const CabecalhoMarketplace = ({ titulo, hrefVoltar, acoes }: Props) => {
  const router = useRouter();
  const voltar = () => {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push(hrefVoltar);
  };
  return (
    <header className={styles.cabecalho}>
      <button type="button" className={styles.botaoRedondo} aria-label="Voltar" onClick={voltar}>
        <span className="material-symbols-outlined" aria-hidden>arrow_back</span>
      </button>
      <h1 className={styles.titulo}>{titulo}</h1>
      <div className={styles.acoesCabecalho}>{acoes}</div>
    </header>
  );
};
