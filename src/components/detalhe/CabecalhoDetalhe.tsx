"use client";

import { useRouter } from "next/navigation";
import styles from "./cabecalho-detalhe.module.css";

type Props = {
  titulo: string;
  onCompartilhar: () => void;
  feedback: string | null;
};

export const CabecalhoDetalhe = ({
  titulo,
  onCompartilhar,
  feedback,
}: Props) => {
  const router = useRouter();

  return (
    <>
      <header className={styles.cabecalho}>
        <div className={styles.inner}>
          <button
            type="button"
            className={styles.botao}
            aria-label="Voltar"
            onClick={() => router.back()}
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <h1 className={styles.titulo}>{titulo}</h1>
          <div className={styles.acoes}>
            <button
              type="button"
              className={`${styles.botao} ${styles.botaoShare}`}
              aria-label="Compartilhar"
              onClick={onCompartilhar}
            >
              <span className="material-symbols-outlined">share</span>
            </button>
          </div>
        </div>
      </header>
      {/* Fora do header: o backdrop-filter dele prenderia o position: fixed do toast. */}
      {feedback ? (
        <p className={styles.toast} role="status">
          {feedback}
        </p>
      ) : null}
    </>
  );
};
