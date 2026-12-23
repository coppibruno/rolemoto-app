"use client";

import { useState } from "react";
import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import type { ItemMenuConfig } from "./itens-menu";
import styles from "./menu-inferior.module.css";

type Props = {
  item: ItemMenuConfig;
  ativo: boolean;
  /** Foto no lugar do ícone (item Perfil). Sem foto, ou se ela falhar, fica o ícone. */
  fotoUrl?: string;
};

export const ItemMenu = ({ item, ativo, fotoUrl }: Props) => {
  const [fotoComErro, setFotoComErro] = useState<string | null>(null);
  const foto = fotoUrl && fotoComErro !== fotoUrl ? fotoUrl : null;

  return (
    <Link
      href={item.href}
      className={`${styles.item} ${ativo ? styles.itemAtivo : ""}`}
      aria-label={item.ariaLabel}
      aria-current={ativo ? "page" : undefined}
    >
      {foto ? (
        <Foto
          src={foto}
          tamanho="mini"
          alt=""
          className={styles.fotoPerfil}
          loading="eager"
          referrerPolicy="no-referrer"
          onError={() => setFotoComErro(foto)}
        />
      ) : (
        <span className={`material-symbols-outlined ${styles.icone}`}>
          {item.icone}
        </span>
      )}
      <span className={styles.label}>{item.label}</span>
    </Link>
  );
};
