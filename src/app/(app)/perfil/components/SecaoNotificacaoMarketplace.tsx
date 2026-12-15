"use client";

import { useState } from "react";
import styles from "@/components/sos/sos.module.css";
import { perfilService } from "../services/perfil.service";

/** SPEC 084 Q32 — interruptor "Mensagens do marketplace" (push de cada mensagem). */
export const SecaoNotificacaoMarketplace = ({ ligado }: { ligado: boolean }) => {
  const [valor, setValor] = useState(ligado);
  const [erro, setErro] = useState(false);

  const alternar = async () => {
    const proximo = !valor;
    setValor(proximo);
    setErro(false);
    try {
      await perfilService.definirMarketplaceMensagens(proximo);
    } catch {
      setValor(!proximo);
      setErro(true);
    }
  };

  return (
    <section className={styles.alertas} aria-labelledby="notif-marketplace-titulo">
      <h3 id="notif-marketplace-titulo" className={styles.alertasTitulo}>Notificações do Marketplace</h3>
      <label className={styles.alertasLinha}>
        <span>Mensagens do marketplace</span>
        <input type="checkbox" role="switch" checked={valor} onChange={() => void alternar()} />
      </label>
      {erro ? (
        <p className={styles.alertasErro} role="alert">Não foi possível salvar. Tente de novo.</p>
      ) : null}
    </section>
  );
};
