"use client";

import Link from "next/link";
import { ehMochilinha } from "@/lib/mochilinha";
import type { TipoConta } from "@/types/vinculo-mochilinha";
import { COPY_TIPO_CONTA } from "../../constants";
import styles from "../mochilinha.module.css";

type Props = {
  tipoConta?: TipoConta;
};

/** Entrada da tela `/perfil/mochilinha` nas ações do próprio perfil. */
export const LinkMochilinha = ({ tipoConta }: Props) => (
  <Link href="/perfil/mochilinha" className={styles.linkMochilinha}>
    <span className="material-symbols-outlined" aria-hidden>
      favorite
    </span>
    {ehMochilinha(tipoConta) ? COPY_TIPO_CONTA.linkMeuPiloto : COPY_TIPO_CONTA.linkMochilinha}
  </Link>
);
