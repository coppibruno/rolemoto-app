"use client";

import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useEffect, useState } from "react";
import {
  VERSOES_APP,
  situacaoVersao,
  urlLoja,
  type PlataformaLoja,
  type SituacaoVersao,
} from "@/lib/versao-app/versao-app";
import styles from "./aviso-atualizar-app.module.css";

const KEY_DISPENSADO = "rolemoto.atualizarApp.dispensado";
/** "Agora não" esconde o aviso por este tempo (ou até sair outra versão). */
const DISPENSA_MS = 3 * 24 * 60 * 60 * 1000;

type Estado = { plataforma: PlataformaLoja; situacao: SituacaoVersao };

/** Só em dev: `?simular-versao-app=android:1.0.5` (o navegador não tem app nativo). */
const simulacaoDev = (): { plataforma: PlataformaLoja; versao: string } | null => {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return null;
  const valor = new URLSearchParams(window.location.search).get("simular-versao-app");
  const [plataforma, versao] = valor?.split(":") ?? [];
  if ((plataforma !== "android" && plataforma !== "ios") || !versao) return null;
  return { plataforma, versao };
};

const versaoInstalada = async (): Promise<{ plataforma: PlataformaLoja; versao: string } | null> => {
  const simulada = simulacaoDev();
  if (simulada) return simulada;
  if (!Capacitor.isNativePlatform()) return null;
  const plataforma = Capacitor.getPlatform();
  if (plataforma !== "android" && plataforma !== "ios") return null;
  const { version } = await App.getInfo();
  return { plataforma, versao: version };
};

const dispensadoAgora = (ultima: string): boolean => {
  try {
    const [versao, quando] = (localStorage.getItem(KEY_DISPENSADO) ?? "").split("|");
    return versao === ultima && Date.now() - Number(quando) < DISPENSA_MS;
  } catch {
    return false;
  }
};

/**
 * Avisa quando o app instalado ficou para trás da loja. As telas vêm do site e
 * já estão em dia; o que envelhece é a casca nativa (GPS, notificação, câmera).
 * Abaixo da mínima a tela bloqueia: a versão quebra algo importante.
 */
export const AvisoAtualizarApp = () => {
  const [estado, setEstado] = useState<Estado | null>(null);

  useEffect(() => {
    let cancelado = false;
    versaoInstalada()
      .then((instalada) => {
        if (cancelado || !instalada) return;
        const versoes = VERSOES_APP[instalada.plataforma];
        const situacao = situacaoVersao(instalada.versao, versoes);
        if (situacao === "em_dia") return;
        if (situacao === "desatualizada" && dispensadoAgora(versoes.ultima)) return;
        setEstado({ plataforma: instalada.plataforma, situacao });
      })
      .catch(() => {
        /* sem versão legível: não incomoda */
      });
    return () => {
      cancelado = true;
    };
  }, []);

  if (!estado) return null;

  const atualizar = () => {
    // Fora do allowNavigation o Capacitor abre a loja pelo sistema.
    window.location.href = urlLoja(estado.plataforma);
  };

  const dispensar = () => {
    try {
      localStorage.setItem(
        KEY_DISPENSADO,
        `${VERSOES_APP[estado.plataforma].ultima}|${Date.now()}`,
      );
    } catch {
      /* sem storage: só some nesta abertura */
    }
    setEstado(null);
  };

  const loja = estado.plataforma === "ios" ? "App Store" : "Play Store";

  if (estado.situacao === "obrigatoria") {
    return (
      <div className={styles.bloqueio} role="alertdialog" aria-modal="true" aria-labelledby="titulo-atualizar-app">
        <div className={styles.cartao}>
          <span className={`material-symbols-outlined ${styles.iconeGrande}`} aria-hidden>
            system_update
          </span>
          <h2 id="titulo-atualizar-app" className={styles.titulo}>
            Atualize o app para continuar
          </h2>
          <p className={styles.texto}>
            Esta versão do Rolê Moto não funciona mais direito. A atualização é rápida e
            mantém seus rolês e gravações.
          </p>
          <button type="button" className={styles.botao} onClick={atualizar}>
            Atualizar na {loja}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.aviso} role="region" aria-label="Atualização do app" data-aviso-atualizar-app>
      <span className={`material-symbols-outlined ${styles.icone}`} aria-hidden>
        system_update
      </span>
      <span className={styles.textoAviso}>Nova versão do app disponível</span>
      <button type="button" className={styles.botaoAviso} onClick={atualizar}>
        Atualizar
      </button>
      <button
        type="button"
        className={styles.fechar}
        onClick={dispensar}
        aria-label="Agora não"
      >
        <span className="material-symbols-outlined" aria-hidden>
          close
        </span>
      </button>
    </div>
  );
};
