"use client";

import { useState } from "react";
import styles from "@/components/sos/sos.module.css";
import { perfilService } from "../services/perfil.service";

/** SPEC 092 AM16 — interruptor "Fotos dos meus eventos" (push de álbum novo). */
export const SecaoNotificacaoFotos = ({ ligado }: { ligado: boolean }) => {
  const [valor, setValor] = useState(ligado);
  const [erro, setErro] = useState(false);

  const alternar = async () => {
    const proximo = !valor;
    setValor(proximo);
    setErro(false);
    try {
      await perfilService.definirFotosEventos(proximo);
    } catch {
      setValor(!proximo);
      setErro(true);
    }
  };

  return (
    <section className={styles.alertas} aria-labelledby="notif-fotos-titulo">
      <h3 id="notif-fotos-titulo" className={styles.alertasTitulo}>Notificações de fotos</h3>
      <label className={styles.alertasLinha}>
        <span>Fotos dos meus eventos</span>
        <input type="checkbox" role="switch" checked={valor} onChange={() => void alternar()} />
      </label>
      {erro ? (
        <p className={styles.alertasErro} role="alert">Não foi possível salvar. Tente de novo.</p>
      ) : null}
    </section>
  );
};
