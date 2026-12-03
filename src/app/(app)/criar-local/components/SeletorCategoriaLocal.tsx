"use client";

import type { CategoriaCatalogo } from "@/types/local";
import { OPCOES_CATEGORIA } from "../constants";
import styles from "../criar-local.module.css";

type Props = {
  valor: CategoriaCatalogo | null;
  onChange: (valor: CategoriaCatalogo) => void;
  erro?: string;
  desabilitado?: boolean;
  /** Serviços (SPEC 075) passam as próprias categorias. */
  opcoes?: { valor: CategoriaCatalogo; label: string }[];
  rotulo?: string;
};

export const SeletorCategoriaLocal = ({
  valor,
  onChange,
  erro,
  desabilitado,
  opcoes = OPCOES_CATEGORIA,
  rotulo = "Categoria do Local *",
}: Props) => {
  const erroId = "categoria-local-erro";

  return (
    <div className={`${styles.cartao} ${erro ? styles.cartaoErro : ""}`}>
      <span className={styles.label} id="categoria-local-label">
        {rotulo}
      </span>
      <div
        className={styles.chips}
        role="radiogroup"
        aria-labelledby="categoria-local-label"
        aria-describedby={erro ? erroId : undefined}
      >
        {opcoes.map((opcao) => {
          const ativo = opcao.valor === valor;
          return (
            <button
              key={opcao.valor}
              type="button"
              role="radio"
              aria-checked={ativo}
              className={`${styles.chip} ${ativo ? styles.chipAtivo : ""}`}
              onClick={() => onChange(opcao.valor)}
              disabled={desabilitado}
            >
              {opcao.label}
            </button>
          );
        })}
      </div>
      {erro ? (
        <p id={erroId} className={styles.erroCampo} role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
};
