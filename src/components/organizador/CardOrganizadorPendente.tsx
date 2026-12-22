"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { PRAZO_APROVACAO, montarMensagemPedido } from "@/lib/organizador";
import { BotaoDirectOrganizador } from "./BotaoDirectOrganizador";
import styles from "./organizador.module.css";

/**
 * SPEC 080 Q3 / SPEC 091 AP5 — "Aguardando aprovação" no perfil e no Início, com
 * os botões do WhatsApp e do Direct. Recusado mostra o motivo e leva a pedir de novo.
 * Some quando aprovado.
 */
export const CardOrganizadorPendente = () => {
  const org = useAuth().usuario?.organizador;
  if (!org || org.status === "aprovado") return null;

  if (org.status === "recusado") {
    return (
      <section className={styles.cartao} aria-label="Pedido para publicar no app">
        <div className={styles.cartaoCabecalho}>
          <span className={`material-symbols-outlined ${styles.cartaoIcone}`} aria-hidden>
            info
          </span>
          <div>
            <h2 className={styles.cartaoTitulo}>Pedido para publicar no app não aprovado</h2>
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

  const mensagem = montarMensagemPedido(org.empresa, org.pedePermissoes ?? []);
  return (
    <section className={styles.cartao} aria-label="Pedido para publicar no app">
      <div className={styles.cartaoCabecalho}>
        <span className={`material-symbols-outlined ${styles.cartaoIcone}`} aria-hidden>
          hourglass_top
        </span>
        <div>
          <h2 className={styles.cartaoTitulo}>Aguardando aprovação</h2>
          <p className={styles.cartaoTexto}>
            Seu pedido ({org.empresa}) está com a equipe. {PRAZO_APROVACAO}. Mande uma mensagem
            para agilizar.
          </p>
        </div>
      </div>
      <BotaoDirectOrganizador mensagem={mensagem} />
    </section>
  );
};
