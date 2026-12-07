"use client";

import Link from "next/link";
import styles from "../feed.module.css";

type Props = {
  total: number;
};

export const AvisoRolesParticipando = ({ total }: Props) => {
  if (total <= 0) return null;

  const rotulo = total === 1 ? "1 rolê" : `${total} rolês`;

  return (
    <Link
      href="/meus-roles"
      className={`${styles.bannerLider} ${styles.avisoParticipando}`}
      data-testid="aviso-roles-participando"
    >
      <span className="material-symbols-outlined" aria-hidden>
        sports_motorsports
      </span>
      <span className={styles.bannerTexto}>
        Você está participando de <strong>{rotulo}</strong>
      </span>
      <span className="material-symbols-outlined" aria-hidden>
        chevron_right
      </span>
    </Link>
  );
};
