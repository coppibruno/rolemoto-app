"use client";

import { useState } from "react";
import styles from "@/components/sos/sos.module.css";
import { perfilService } from "../services/perfil.service";

/** Ranking público (km, países e cidades): interruptor "Aparecer nos rankings". */
export const SecaoAparecerRankings = ({ ligado }: { ligado: boolean }) => {
  const [valor, setValor] = useState(ligado);
  const [erro, setErro] = useState(false);

  const alternar = async () => {
    const proximo = !valor;
    setValor(proximo);
    setErro(false);
    try {
      await perfilService.definirAparecerNosRankings(proximo);
    } catch {
      setValor(!proximo);
      setErro(true);
    }
  };

  return (
    <section className={styles.alertas} aria-labelledby="rankings-titulo">
      <h3 id="rankings-titulo" className={styles.alertasTitulo}>Rankings</h3>
      <label className={styles.alertasLinha}>
        <span>Aparecer nos rankings</span>
        <input type="checkbox" role="switch" checked={valor} onChange={() => void alternar()} />
      </label>
      <p className={styles.alertasTexto}>
        Mostra seu nome, foto e quanto você rodou nas listas de km, países e cidades.
      </p>
      {erro ? (
        <p className={styles.alertasErro} role="alert">Não foi possível salvar. Tente de novo.</p>
      ) : null}
    </section>
  );
};
