"use client";

import styles from "../criar-role.module.css";

type Props = {
  valor: boolean;
  onChange: (valor: boolean) => void;
  desabilitado?: boolean;
};

/** SPEC 076 CR6 — só aparece para criador verificado pela operação. */
export const CampoLocalizacaoAoVivo = ({ valor, onChange, desabilitado }: Props) => (
  <div className={styles.cartao}>
    <div className={styles.labelLinha}>
      <span className={styles.label} id="loc-ao-vivo-label">
        <span className="material-symbols-outlined" aria-hidden>
          share_location
        </span>
        Localização em tempo real
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={valor}
        aria-labelledby="loc-ao-vivo-label"
        aria-describedby="loc-ao-vivo-dica"
        className={`${styles.chaveLocalizacao} ${valor ? styles.chaveLocalizacaoAtiva : ""}`}
        onClick={() => onChange(!valor)}
        disabled={desabilitado}
      >
        <span className={styles.chaveLocalizacaoBolinha} />
      </button>
    </div>
    <p id="loc-ao-vivo-dica" className={styles.hintRitmo}>
      Quem entrar pode compartilhar a posição durante o rolê. Liga mapa do grupo e SOS.
    </p>
  </div>
);
