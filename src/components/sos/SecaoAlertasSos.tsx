"use client";

import { useState } from "react";
import { perfilService } from "@/app/(app)/perfil/services/perfil.service";
import { ehAndroidNativo } from "@/lib/sirene-sos";
import { useAlertasSos } from "./useAlertasSos";
import styles from "./sos.module.css";

type Props = {
  /** `usuario.sosSirene` — ausente = ligada. */
  sosSirene?: boolean;
};

/** SPEC 079 (SIR8) — seção "Alertas de SOS" nas configurações. */
export const SecaoAlertasSos = ({ sosSirene }: Props) => {
  const { nativo, estado, testeFalhou, testar, abrirAjustes } = useAlertasSos();
  const [ligada, setLigada] = useState(sosSirene !== false);
  const [erro, setErro] = useState(false);

  const alternar = async () => {
    const proximo = !ligada;
    setLigada(proximo);
    setErro(false);
    try {
      await perfilService.definirSosSirene(proximo);
    } catch {
      setLigada(!proximo);
      setErro(true);
    }
  };

  if (!nativo) {
    return (
      <section className={styles.alertas} aria-labelledby="alertas-sos-titulo">
        <h3 id="alertas-sos-titulo" className={styles.alertasTitulo}>Alertas de SOS</h3>
        <p className={styles.alertasTexto}>
          No app do Rolemoto, o SOS do rolê toca uma sirene no seu celular, mesmo no silencioso.
        </p>
      </section>
    );
  }

  return (
    <section className={styles.alertas} aria-labelledby="alertas-sos-titulo">
      <h3 id="alertas-sos-titulo" className={styles.alertasTitulo}>Alertas de SOS</h3>
      <label className={styles.alertasLinha}>
        <span>Sirene no SOS</span>
        <input
          type="checkbox"
          role="switch"
          checked={ligada}
          onChange={() => void alternar()}
        />
      </label>
      {ehAndroidNativo() ? (
        <div className={styles.alertasLinha}>
          <span>Tocar no Não Perturbe</span>
          {estado?.ignoraNaoPerturbe ? (
            <span className={styles.alertasEstado}>Ativo</span>
          ) : (
            <button type="button" className={styles.alertasBotao} onClick={() => void abrirAjustes()}>
              Ativar
            </button>
          )}
        </div>
      ) : null}
      <button type="button" className={styles.alertasBotao} onClick={() => void testar()}>
        Testar sirene
      </button>
      <p className={styles.alertasTexto}>Confira o volume de alarme.</p>
      {testeFalhou ? (
        <p className={styles.alertasErro} role="alert">
          {estado?.notificacoesAtivas === false
            ? "As notificações do Rolemoto estão desligadas no Android, por isso a sirene não toca. Ative em Ajustes."
            : "Não foi possível tocar o teste. Veja se as notificações estão ativas."}
        </p>
      ) : null}
      {testeFalhou && estado?.notificacoesAtivas === false ? (
        <button type="button" className={styles.alertasBotao} onClick={() => void abrirAjustes()}>
          Abrir ajustes de notificação
        </button>
      ) : null}
      {erro ? (
        <p className={styles.alertasErro} role="alert">Não foi possível salvar. Tente de novo.</p>
      ) : null}
    </section>
  );
};
