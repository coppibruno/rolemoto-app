"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { LogoRolemoto } from "@/components/marca/LogoRolemoto";
import { BotaoMensagens } from "./BotaoMensagens";
import { BotaoNotificacoes } from "./BotaoNotificacoes";
import styles from "../feed.module.css";

export const CabecalhoFeed = () => {
  const { usuario } = useAuth();

  return (
    <header className={styles.cabecalho}>
      <div className={styles.cabecalhoInner}>
        <h1 className={styles.cabecalhoMarca}>
          <LogoRolemoto width={96} height={32} className={styles.logo} priority />
        </h1>

        <div className={styles.cabecalhoAcoes}>
          <Link
            href="/pilotos"
            className={styles.encontrarPilotos}
            aria-label="Encontrar pilotos"
          >
            <span className="material-symbols-outlined" aria-hidden>
              search
            </span>
          </Link>
          <BotaoNotificacoes habilitado={Boolean(usuario)} />
          <BotaoMensagens habilitado={Boolean(usuario)} />
        </div>
      </div>
    </header>
  );
};
