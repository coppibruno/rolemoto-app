"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import styles from "@/app/(app)/perfil/mochilinha/mochilinha.module.css";

/** SPEC 078 — atalho "Motoclubes" nas ações do próprio perfil. */
export const LinkMotoclube = () => {
  const { usuario } = useAuth();
  return (
    <Link href={usuario?.motoclube ? "/perfil/motoclube" : "/motoclubes"} className={styles.linkMochilinha}>
      <span className="material-symbols-outlined" aria-hidden>
        shield
      </span>
      {usuario?.motoclube ? `Motoclube · ${usuario.motoclube.sigla}` : "Motoclubes"}
    </Link>
  );
};
