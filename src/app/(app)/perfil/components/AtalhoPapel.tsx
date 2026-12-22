"use client";

import Link from "next/link";
import { atalhosDoPapel } from "@/lib/atalhos-papel";
import type { Usuario } from "@/types/user";
import styles from "../perfil.module.css";

type Props = {
  usuario: Usuario;
};

/** SPEC 092 AM11 — um espaço só, logo abaixo de "Editar perfil", com o atalho do que a pessoa é. */
export const AtalhoPapel = ({ usuario }: Props) => {
  const atalhos = atalhosDoPapel(usuario);
  if (atalhos.length === 0) return null;

  return (
    <nav className={styles.atalhosPapel} aria-label="Atalhos do seu papel">
      {atalhos.map((atalho) => (
        <Link
          key={atalho.id}
          href={atalho.href}
          className={`${styles.atalhoPapel} ${atalhos.length === 1 ? styles.atalhoPapelUnico : ""}`}
        >
          <span className="material-symbols-outlined" aria-hidden>
            {atalho.icone}
          </span>
          <span className={styles.atalhoPapelTextos}>
            <span className={styles.atalhoPapelRotulo}>{atalho.rotulo}</span>
            {atalho.sub ? <span className={styles.atalhoPapelSub}>{atalho.sub}</span> : null}
          </span>
        </Link>
      ))}
    </nav>
  );
};
