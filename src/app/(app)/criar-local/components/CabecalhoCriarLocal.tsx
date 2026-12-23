"use client";

import Link from "next/link";
import { LogoRolemoto } from "@/components/marca/LogoRolemoto";
import { TITULO_PAGINA } from "../constants";
import styles from "../criar-local.module.css";

type Props = {
  titulo?: string;
};

export const CabecalhoCriarLocal = ({ titulo = TITULO_PAGINA }: Props) => {
  return (
    <header className={styles.cabecalho}>
      <div className={styles.cabecalhoInner}>
        <div className={styles.cabecalhoEsquerda}>
          <Link
            href="/explorar"
            className={styles.botaoVoltar}
            aria-label="Voltar para os rolês"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </Link>
          <LogoRolemoto width={84} height={28} className={styles.logo} priority />
          <h1 className={styles.tituloPagina}>{titulo}</h1>
        </div>
      </div>
    </header>
  );
};
