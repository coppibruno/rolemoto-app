"use client";

import Link from "next/link";
import { LogoRolemoto } from "@/components/marca/LogoRolemoto";
import { useAuth } from "@/hooks/useAuth";
import { TITULO_PAGINA } from "../constants";
import styles from "../criar-local.module.css";

type Props = {
  titulo?: string;
};

export const CabecalhoCriarLocal = ({ titulo = TITULO_PAGINA }: Props) => {
  const { usuario } = useAuth();
  const fotoUrl = usuario?.fotoUrl ?? "";
  const nome = usuario?.nome ?? "";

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
        <Link href="/perfil" className={styles.avatarHeader} aria-label="Perfil">
          {fotoUrl ? (
            <img
              src={fotoUrl}
              alt={nome ? `Foto de ${nome}` : "Foto de perfil"}
              className={styles.avatarImg}
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className={styles.avatarPlaceholder} aria-hidden>
              <span className="material-symbols-outlined">account_circle</span>
            </span>
          )}
        </Link>
      </div>
    </header>
  );
};
