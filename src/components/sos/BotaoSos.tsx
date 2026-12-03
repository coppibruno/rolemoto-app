"use client";

import Link from "next/link";
import { urlEnviarSos } from "./constants";
import styles from "./sos.module.css";

type Props = {
  roleId: string;
  /** `compacto` = atalho no painel de gravação. */
  variante?: "grande" | "compacto";
};

/** SPEC 073 (SOS6) — botão vermelho que abre a folha de envio. */
export const BotaoSos = ({ roleId, variante = "grande" }: Props) => (
  <Link
    href={urlEnviarSos(roleId)}
    className={`${styles.botaoSos} ${variante === "compacto" ? styles.botaoSosCompacto : ""}`}
    aria-label="SOS: pedir ajuda a todos do rolê"
  >
    <span className="material-symbols-outlined" aria-hidden>
      sos
    </span>
    <span className={styles.botaoSosTextos}>
      <span className={styles.botaoSosRotulo}>SOS</span>
      {variante === "grande" ? (
        <span className={styles.botaoSosDica}>Pedir ajuda a todos do rolê</span>
      ) : null}
    </span>
  </Link>
);
