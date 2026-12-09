"use client";

import { useEffect, useState } from "react";
import { Preferences } from "@capacitor/preferences";
import { ehAndroidNativo, sireneDisponivel } from "@/lib/sirene-sos";
import { useAlertasSos } from "./useAlertasSos";
import styles from "./sos.module.css";

export const PREF_INTRO_SIRENE = "rolemoto.sirene.introVista";

/**
 * SPEC 079 (SIR7) — tela explicativa na primeira entrada em rolê. Só no app nativo, uma vez só;
 * "Agora não" apenas fecha e nunca bloqueia a entrada.
 */
export const IntroSirene = () => {
  const [aberta, setAberta] = useState(false);
  const { testar, abrirAjustes } = useAlertasSos();

  useEffect(() => {
    if (!sireneDisponivel()) return;
    let ativo = true;
    void Preferences.get({ key: PREF_INTRO_SIRENE }).then(({ value }) => {
      if (ativo && value !== "1") setAberta(true);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const fechar = () => {
    setAberta(false);
    void Preferences.set({ key: PREF_INTRO_SIRENE, value: "1" });
  };

  if (!aberta) return null;

  return (
    <div className={styles.introFundo} role="dialog" aria-modal="true" aria-labelledby="intro-sirene-titulo">
      <div className={styles.introCard}>
        <span className="material-symbols-outlined" aria-hidden>sos</span>
        <h2 id="intro-sirene-titulo" className={styles.alertasTitulo}>Sirene do SOS</h2>
        <p className={styles.alertasTexto}>
          Se alguém do seu rolê pedir SOS, seu celular toca uma sirene, mesmo no silencioso.
        </p>
        <button type="button" className={styles.alertasBotao} onClick={() => void testar()}>
          Testar sirene
        </button>
        {ehAndroidNativo() ? (
          <button type="button" className={styles.alertasBotao} onClick={() => void abrirAjustes()}>
            Tocar também no Não Perturbe
          </button>
        ) : null}
        <button type="button" className={styles.introAgoraNao} onClick={fechar}>
          Agora não
        </button>
      </div>
    </div>
  );
};
