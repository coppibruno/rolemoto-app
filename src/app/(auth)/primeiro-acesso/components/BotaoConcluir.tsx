"use client";

import { COPY } from "../constants";
import styles from "../primeiro-acesso.module.css";

type Props = {
  valido: boolean;
  ocupado: boolean;
  /** Texto abaixo do botão; padrão é o do piloto. */
  rodape?: string;
  /** Texto do botão; padrão "Entrar nos rolês". */
  rotulo?: string;
};

export const BotaoConcluir = ({
  valido,
  ocupado,
  rodape = COPY.rodape,
  rotulo = COPY.ctaIdle,
}: Props) => {
  return (
    <div className={styles.ctaBloco}>
      <button
        type="submit"
        className={styles.botaoConcluir}
        disabled={!valido || ocupado}
      >
        {ocupado ? (
          <>
            <span className={`material-symbols-outlined ${styles.iconeGirando}`} aria-hidden>
              progress_activity
            </span>
            {COPY.ctaEnviando}
          </>
        ) : (
          rotulo
        )}
      </button>
      <p className={styles.rodape}>{rodape}</p>
    </div>
  );
};
