"use client";

import { useState } from "react";
import { useFocoModal } from "@/hooks/useFocoModal";
import type { PessoaMarketplace } from "@/types/marketplace";
import styles from "../marketplace.module.css";

type Props = {
  interessados: PessoaMarketplace[];
  onFechar: () => void;
  /** `null` = não quero indicar (Q12, opcional). */
  onConfirmar: (uid: string | null) => void;
};

/** "Para quem você vendeu?" — escolhe uma das conversas do anúncio, opcionalmente. */
export const FolhaVendido = ({ interessados, onFechar, onConfirmar }: Props) => {
  const folhaRef = useFocoModal(onFechar);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  return (
    <div className={styles.folhaFundo} onClick={onFechar}>
      <div
        className={styles.folha}
        ref={folhaRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-vendido"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="titulo-vendido" className={styles.folhaTitulo}>Marcar como vendido</h2>
        <p className={styles.ajuda}>
          O anúncio sai da vitrine e as conversas recebem o aviso. Novos interessados não podem mais
          chamar você.
        </p>
        {interessados.length > 0 ? (
          <>
            <span className={styles.rotulo}>Para quem você vendeu? (opcional)</span>
            {interessados.map((p) => (
              <button
                key={p.uid}
                type="button"
                className={`${styles.escolha} ${escolhido === p.uid ? styles.escolhaAtiva : ""}`}
                aria-pressed={escolhido === p.uid}
                onClick={() => setEscolhido(escolhido === p.uid ? null : p.uid)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.fotoUrl || "/icons/icon-192.png"} alt="" className={`${styles.avatar} ${styles.avatarPequeno}`} />
                {p.nome}
              </button>
            ))}
          </>
        ) : null}
        <div className={styles.linhaBotoes}>
          <button type="button" className={styles.botaoSecundario} onClick={onFechar}>Cancelar</button>
          <button type="button" className={styles.botaoPrimario} onClick={() => onConfirmar(escolhido)}>
            Confirmar venda
          </button>
        </div>
      </div>
    </div>
  );
};
