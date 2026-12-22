"use client";

import { useEffect, useState } from "react";
import { relampagoService } from "@/lib/mapa/relampago.service";
import styles from "@/components/sos/sos.module.css";

/** SPEC 083 (E2) — "Avisar rolê relâmpago perto de mim" (ligado por padrão). */
export const AvisoRelampago = () => {
  const [ativo, setAtivo] = useState<boolean | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(false);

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
    setErro(false);
    setAtivo(novo);
    try {
      await relampagoService.definirAviso(novo);
    } catch {
      setAtivo(!novo);
      setErro(true);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <section className={styles.alertas} aria-labelledby="relampago-titulo">
      <h3 id="relampago-titulo" className={styles.alertasTitulo}>Rolê relâmpago</h3>
      <label className={styles.alertasLinha}>
        <span>Avisar rolê relâmpago perto de mim</span>
        <input type="checkbox" role="switch" checked={ativo} disabled={salvando} onChange={() => void alternar()} />
      </label>
      {erro ? (
        <p className={styles.alertasErro} role="alert">Não foi possível salvar. Tente de novo.</p>
      ) : null}
    </section>
  );
};
