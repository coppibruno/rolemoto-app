"use client";

import { useRouter } from "next/navigation";
import { COPY_MOCHILINHA } from "../constants";
import { GestaoMochilinha } from "./GestaoMochilinha";
import styles from "../mochilinha.module.css";

/** SPEC 070 — pedidos recebidos, meu vínculo, mudar relação, desvincular, pedir. */
export const TelaMochilinha = () => {
  const router = useRouter();

  return (
    <div className={styles.tela}>
      <header className={styles.cabecalho}>
        <button
          type="button"
          className={styles.voltar}
          aria-label="Voltar"
          onClick={() => router.push("/perfil")}
        >
          <span className="material-symbols-outlined" aria-hidden>
            arrow_back
          </span>
        </button>
        <h1 className={styles.tituloPagina}>{COPY_MOCHILINHA.titulo}</h1>
      </header>
      <GestaoMochilinha />
    </div>
  );
};
