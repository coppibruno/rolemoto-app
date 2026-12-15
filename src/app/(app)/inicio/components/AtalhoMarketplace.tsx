"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useMarketplaceNaoLidas } from "@/hooks/useMarketplaceNaoLidas";
import styles from "./atalho-marketplace.module.css";

/** SPEC 084 Q8 — atalho 🛒 Marketplace no topo do Início, com selo de não lidas do chat. */
export const AtalhoMarketplace = () => {
  const { usuario } = useAuth();
  const liberado = usuario?.marketplaceLiberado === true;
  const naoLidas = useMarketplaceNaoLidas(liberado);
  if (!liberado) return null;
  return (
    <Link href="/marketplace" className={styles.atalho}>
      <span className="material-symbols-outlined" aria-hidden>storefront</span>
      <span className={styles.texto}>
        <strong>Marketplace</strong>
        <span>Compre e venda moto, equipamento e peça</span>
      </span>
      {naoLidas > 0 ? (
        <span className={styles.selo} aria-label={`${naoLidas} conversas não lidas`}>
          {naoLidas > 9 ? "9+" : naoLidas}
        </span>
      ) : (
        <span className="material-symbols-outlined" aria-hidden>chevron_right</span>
      )}
    </Link>
  );
};
