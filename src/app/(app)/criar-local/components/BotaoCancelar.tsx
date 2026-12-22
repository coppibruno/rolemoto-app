"use client";

import Link from "next/link";
import styles from "../criar-local.module.css";

type Props = {
  desabilitado?: boolean;
  /** Edição: volta para o detalhe em vez do Explorar (SPEC 091 AP7). */
  href?: string;
};

export const BotaoCancelar = ({ desabilitado, href = "/explorar" }: Props) => {
  return (
    <Link
      href={href}
      className={`${styles.botaoCancelar} ${
        desabilitado ? styles.botaoCancelarDesabilitado : ""
      }`}
      aria-disabled={desabilitado}
      tabIndex={desabilitado ? -1 : undefined}
    >
      Cancelar
    </Link>
  );
};
