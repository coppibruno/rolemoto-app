"use client";

import { useEffect, useState } from "react";
import { relampagoService } from "@/lib/mapa/relampago.service";
import styles from "../perfil.module.css";

/** SPEC 083 (E2) — "Avisar rolê relâmpago perto de mim" (ligado por padrão). */
export const AvisoRelampago = () => {
  const [ativo, setAtivo] = useState<boolean | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let vivo = true;
    relampagoService
      .aviso()
      .then((r) => vivo && setAtivo(r.ativo))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  if (ativo === null) return null;

  const alternar = async () => {
    if (salvando) return;
    const novo = !ativo;
    setSalvando(true);
    setAtivo(novo);
    try {
      await relampagoService.definirAviso(novo);
    } catch {
      setAtivo(!novo);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={ativo}
      className={styles.meusPontosLinha}
      onClick={() => void alternar()}
      disabled={salvando}
    >
      <span className="material-symbols-outlined" aria-hidden>bolt</span>
      <span className={styles.meusPontosNome}>Avisar rolê relâmpago perto de mim</span>
      <span className="material-symbols-outlined" aria-hidden>
        {ativo ? "toggle_on" : "toggle_off"}
      </span>
    </button>
  );
};
