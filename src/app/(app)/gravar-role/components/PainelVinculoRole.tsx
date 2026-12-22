"use client";

import Link from "next/link";
import styles from "@/components/telemetria/telemetria.module.css";
import { COPY_VINCULO_ROLE } from "../constants";
import type { VinculoRole } from "../hooks/useVinculoRole";
import local from "./painel-vinculo-role.module.css";

type Props = {
  vinculo: VinculoRole;
  /** `false` antes de iniciar: dá para escolher gravar avulso. */
  gravando: boolean;
  nativo: boolean;
  gravarVinculado: boolean;
  onGravarVinculado: (valor: boolean) => void;
  compartilhar: boolean;
  alterando: boolean;
  erro: string | null;
  onCompartilhar: (valor: boolean) => void;
};

/** SPEC 072 — "Gravar este rolê" e o interruptor do comboio. */
export const PainelVinculoRole = ({
  vinculo,
  gravando,
  nativo,
  gravarVinculado,
  onGravarVinculado,
  compartilhar,
  alterando,
  erro,
  onCompartilhar,
}: Props) => {
  const comboioHref = `/roles/${encodeURIComponent(vinculo.roleId)}/ao-vivo/comboio`;
  const mostrarComboio = vinculo.comboio && (gravando || gravarVinculado || !nativo);

  return (
    <section className={`${styles.card} ${local.painel}`} aria-label="Rolê ao vivo">
      {nativo && !gravando ? (
        <label className={local.linha}>
          <input
            type="checkbox"
            className={local.check}
            checked={gravarVinculado}
            onChange={(e) => onGravarVinculado(e.target.checked)}
          />
          <span className={local.textos}>
            <span className={local.rotulo}>{COPY_VINCULO_ROLE.gravarEste}</span>
            <span className={local.dica}>
              {COPY_VINCULO_ROLE.gravarEsteDica(vinculo.titulo)}
            </span>
          </span>
        </label>
      ) : (
        <p className={local.rotulo}>
          <span className="material-symbols-outlined" aria-hidden>
            sensors
          </span>{" "}
          {vinculo.titulo}
        </p>
      )}

      {mostrarComboio && nativo ? (
        <label className={local.linha}>
          <input
            type="checkbox"
            role="switch"
            className={local.check}
            checked={compartilhar}
            disabled={alterando}
            onChange={(e) => onCompartilhar(e.target.checked)}
          />
          <span className={local.textos}>
            <span className={local.rotulo}>
              {gravando && compartilhar
                ? COPY_VINCULO_ROLE.compartilhando
                : COPY_VINCULO_ROLE.compartilhar}
            </span>
            <span className={local.dica}>{COPY_VINCULO_ROLE.compartilharDica}</span>
          </span>
        </label>
      ) : null}

      {vinculo.comboio && !nativo ? (
        <p className={local.dica} role="note">
          {COPY_VINCULO_ROLE.web}
        </p>
      ) : null}

      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}

      {vinculo.comboio ? (
        <Link href={comboioHref} className={`${styles.ctaSecundario} ${styles.ctaNeutro}`}>
          {COPY_VINCULO_ROLE.verComboio}
        </Link>
      ) : gravando ? (
        // Comboio desligado: sem isto o cartão ficava só com o título.
        <>
          <p className={local.dica}>{COPY_VINCULO_ROLE.gravandoNeste}</p>
          <Link
            href={`/roles/${encodeURIComponent(vinculo.roleId)}/ao-vivo`}
            className={`${styles.ctaSecundario} ${styles.ctaNeutro}`}
          >
            {COPY_VINCULO_ROLE.verRole}
          </Link>
        </>
      ) : null}
    </section>
  );
};
