"use client";

import { useRouter } from "next/navigation";
import { TITULO_TELA } from "../constants";
import styles from "../ao-vivo.module.css";

export const CabecalhoAoVivo = () => {
  const router = useRouter();

  return (
    <header className={styles.cabecalho}>
      <div className={styles.cabecalhoInner}>
        <button
          type="button"
          className={styles.botaoIcone}
          aria-label="Voltar"
          onClick={() => router.back()}
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className={styles.tituloTela}>{TITULO_TELA}</h1>
        <span className={styles.botaoIcone} aria-hidden />
      </div>
    </header>
  );
};
