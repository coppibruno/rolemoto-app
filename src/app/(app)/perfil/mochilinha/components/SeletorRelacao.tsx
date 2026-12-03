"use client";

import { OPCOES_RELACAO } from "@/lib/mochilinha";
import type { RelacaoMochilinha } from "@/types/vinculo-mochilinha";
import styles from "../mochilinha.module.css";

type Props = {
  valor: RelacaoMochilinha | null;
  onChange: (valor: RelacaoMochilinha) => void;
  /** Some da lista (ex.: a relação atual numa mudança). */
  ocultar?: RelacaoMochilinha;
  desabilitado?: boolean;
};

export const SeletorRelacao = ({ valor, onChange, ocultar, desabilitado }: Props) => (
  <div className={styles.chips} role="radiogroup" aria-label="Relação">
    {OPCOES_RELACAO.filter((opcao) => opcao.valor !== ocultar).map((opcao) => (
      <button
        key={opcao.valor}
        type="button"
        role="radio"
        aria-checked={valor === opcao.valor}
        className={`${styles.chip} ${valor === opcao.valor ? styles.chipAtivo : ""}`}
        onClick={() => onChange(opcao.valor)}
        disabled={desabilitado}
      >
        {opcao.label}
      </button>
    ))}
  </div>
);
