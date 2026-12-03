"use client";

import Link from "next/link";
import type { SosItem } from "@/types/sos";
import { COPY_SOS, ROTULO_TIPO_SOS, tempoDesde, urlAlertaSos } from "./constants";
import styles from "./sos.module.css";

type Props = {
  abertos: SosItem[];
};

/** SPEC 073 (SOS8) — SOS abertos no topo da central e do painel de gravação. */
export const FaixaSos = ({ abertos }: Props) => {
  if (abertos.length === 0) return null;
  return (
    <ul className={styles.faixa} role="alert" aria-label="SOS abertos">
      {abertos.map((sos) => (
        <li key={sos.id}>
          <Link href={urlAlertaSos(sos.roleId, sos.id)} className={styles.faixaItem}>
            <span className={`material-symbols-outlined ${styles.faixaIcone}`} aria-hidden>
              sos
            </span>
            <span className={styles.faixaTextos}>
              <span className={styles.faixaTitulo}>
                {sos.souAutor
                  ? `Seu SOS: ${ROTULO_TIPO_SOS[sos.tipo]}`
                  : COPY_SOS.faixaUm(sos.autor.nome, ROTULO_TIPO_SOS[sos.tipo])}
              </span>
              <span className={styles.faixaDica}>
                {tempoDesde(sos.ultimoEnvioEm)}
                {sos.indo.length > 0 ? ` · ${sos.indo.length} indo` : ""}
              </span>
            </span>
            <span className={styles.faixaVer}>{COPY_SOS.faixaVer}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
};
