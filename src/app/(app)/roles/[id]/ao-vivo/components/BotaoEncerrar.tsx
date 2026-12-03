"use client";

import { CTA_ENCERRANDO, CTA_ENCERRAR } from "../constants";
import styles from "../ao-vivo.module.css";

type Props = {
  encerrando: boolean;
  onEncerrar: () => void;
};

/** Só o líder, só com o rolê ao vivo. A confirmação fica no hook. */
export const BotaoEncerrar = ({ encerrando, onEncerrar }: Props) => (
  <button
    type="button"
    className={styles.botaoEncerrar}
    onClick={onEncerrar}
    disabled={encerrando}
  >
    <span className="material-symbols-outlined" aria-hidden>
      flag
    </span>
    {encerrando ? CTA_ENCERRANDO : CTA_ENCERRAR}
  </button>
);
