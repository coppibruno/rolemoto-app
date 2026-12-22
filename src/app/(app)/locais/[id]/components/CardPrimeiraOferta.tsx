"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import styles from "../local-detalhe.module.css";

type Props = {
  localId: string;
  souDono: boolean;
};

/** SPEC 091 AP11 — logo após criar o local (`?novo=1`), o dono é levado a criar a primeira oferta. */
export const CardPrimeiraOferta = ({ localId, souDono }: Props) => {
  const novo = useSearchParams().get("novo") === "1";
  if (!novo || !souDono) return null;
  return (
    <div className={styles.blocoDono}>
      <p className={styles.blocoDonoTexto}>
        <strong>Próximo passo:</strong> crie sua primeira oferta para atrair quem passa por aqui.
      </p>
      <Link href={`/locais/${localId}/ofertas/nova`} className={styles.botaoDono}>
        Criar oferta
      </Link>
    </div>
  );
};
