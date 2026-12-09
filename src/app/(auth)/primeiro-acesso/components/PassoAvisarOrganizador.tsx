"use client";

import { useState } from "react";
import { BotaoDirectOrganizador } from "@/components/organizador/BotaoDirectOrganizador";
import { COPY } from "../constants";
import styles from "../primeiro-acesso.module.css";

type Props = {
  onConcluir: () => Promise<void>;
};

/** SPEC 080 — depois de criar a conta de organizador: pedir aprovação no Direct. */
export const PassoAvisarOrganizador = ({ onConcluir }: Props) => {
  const [ocupado, setOcupado] = useState(false);

  const sair = async () => {
    setOcupado(true);
    await onConcluir();
  };

  return (
    <div className={styles.formulario}>
      <header className={styles.cabecalho}>
        <h1 className={styles.titulo}>{COPY.organizadorTitulo}</h1>
        <p className={styles.subtitulo}>{COPY.organizadorSubtitulo}</p>
      </header>
      <BotaoDirectOrganizador mostrarMensagem />
      <div className={styles.ctaBloco}>
        <button
          type="button"
          className={styles.botaoConcluir}
          onClick={() => void sair()}
          disabled={ocupado}
        >
          {COPY.organizadorEntrar}
        </button>
      </div>
    </div>
  );
};
