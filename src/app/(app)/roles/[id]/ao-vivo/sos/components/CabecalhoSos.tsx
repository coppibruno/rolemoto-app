"use client";

import { useRouter } from "next/navigation";
import styles from "../../ao-vivo.module.css";

type Props = { titulo: string; roleId: string };

export const CabecalhoSos = ({ titulo, roleId }: Props) => {
  const router = useRouter();
  return (
    <header className={styles.cabecalho}>
      <div className={styles.cabecalhoInner}>
        <button
          type="button"
          className={styles.botaoIcone}
          aria-label="Voltar para a central do rolê"
          onClick={() => router.push(`/roles/${encodeURIComponent(roleId)}/ao-vivo`)}
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className={styles.tituloTela}>{titulo}</h1>
        <span className={styles.botaoIcone} aria-hidden />
      </div>
    </header>
  );
};
