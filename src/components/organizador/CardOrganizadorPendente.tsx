"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { BotaoDirectOrganizador } from "./BotaoDirectOrganizador";
import styles from "./organizador.module.css";

/**
 * SPEC 080 Q3 — "Aguardando aprovação" no perfil e no Início, com o botão do
 * Direct. Recusado mostra o motivo e leva a pedir de novo. Some quando aprovado.
 */
export const CardOrganizadorPendente = () => {
  const org = useAuth().usuario?.organizador;
  if (!org || org.status === "aprovado") return null;

  if (org.status === "recusado") {
    return (
      <section className={styles.cartao} aria-label="Pedido de organizador">
        <div className={styles.cartaoCabecalho}>
          <span className={`material-symbols-outlined ${styles.cartaoIcone}`} aria-hidden>
            info
          </span>
          <div>
            <h2 className={styles.cartaoTitulo}>Pedido de organizador não aprovado</h2>
            <p className={styles.cartaoTexto}>
              {org.motivo ?? "Fale com a gente no Instagram @rolemotobr."}
            </p>
          </div>
        </div>
        <Link href="/perfil/organizador" className={styles.botaoSecundario}>
          Pedir de novo
        </Link>
      </section>
    );
  }

  return (
    <section className={styles.cartao} aria-label="Pedido de organizador">
      <div className={styles.cartaoCabecalho}>
        <span className={`material-symbols-outlined ${styles.cartaoIcone}`} aria-hidden>
          hourglass_top
        </span>
        <div>
          <h2 className={styles.cartaoTitulo}>Aguardando aprovação</h2>
          <p className={styles.cartaoTexto}>
            Seu pedido de organizador ({org.empresa}) está com a equipe. Mande uma mensagem no
            Instagram para agilizar.
          </p>
        </div>
      </div>
      <BotaoDirectOrganizador />
    </section>
  );
};
