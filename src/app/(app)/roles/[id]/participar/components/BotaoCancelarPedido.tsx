"use client";

import styles from "../confirmacao-role.module.css";

type Props = {
  disabled?: boolean;
  /** "Sair do rolê" quando a pessoa já está dentro (rolê aberto). */
  rotulo?: string;
  onClick: () => void;
};

export const BotaoCancelarPedido = ({ disabled, rotulo = "Cancelar Pedido", onClick }: Props) => {
  return (
    <button
      type="button"
      className={`${styles.botaoSecundario} ${styles.botaoCancelar}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={rotulo}
    >
      <span className="material-symbols-outlined">close</span>
      <span className={styles.labelSecundario}>{rotulo}</span>
    </button>
  );
};
