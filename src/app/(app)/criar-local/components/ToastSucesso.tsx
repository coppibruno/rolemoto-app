"use client";

import { TOAST_SUBTITULO, TOAST_TITULO } from "../constants";
import styles from "../criar-local.module.css";

type Props = {
  visivel: boolean;
  titulo?: string;
  subtitulo?: string;
};

export const ToastSucesso = ({
  visivel,
  titulo = TOAST_TITULO,
  subtitulo = TOAST_SUBTITULO,
}: Props) => {
  if (!visivel) return null;

  return (
    <div className={styles.toast} role="status">
      <span className="material-symbols-outlined" aria-hidden>
        task_alt
      </span>
      <div className={styles.toastTextos}>
        <span className={styles.toastTitulo}>{titulo}</span>
        <span className={styles.toastSubtitulo}>{subtitulo}</span>
      </div>
    </div>
  );
};
