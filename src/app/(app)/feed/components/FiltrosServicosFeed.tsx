"use client";

import { OPCOES_CATEGORIA_SERVICO } from "@/lib/categoria-servico";
import type { CategoriaServico } from "@/types/local";
import styles from "../feed.module.css";

type Props = {
  valor: CategoriaServico | null;
  onChange: (valor: CategoriaServico | null) => void;
};

/** SPEC 076 CR1 — no lugar dos chips de data e ritmo. */
export const FiltrosServicosFeed = ({ valor, onChange }: Props) => (
  <div className={styles.chipsGrupo} role="group" aria-label="Categoria de serviço">
    <button
      type="button"
      aria-pressed={valor === null}
      className={`${styles.chip} ${valor === null ? styles.chipAtivo : ""}`}
      onClick={() => onChange(null)}
    >
      Todos
    </button>
    {OPCOES_CATEGORIA_SERVICO.map((opcao) => {
      const ativo = valor === opcao.valor;
      return (
        <button
          key={opcao.valor}
          type="button"
          aria-pressed={ativo}
          className={`${styles.chip} ${ativo ? styles.chipAtivo : ""}`}
          onClick={() => onChange(ativo ? null : opcao.valor)}
        >
          <span className="material-symbols-outlined" aria-hidden>
            {opcao.icone}
          </span>
          {opcao.label}
        </button>
      );
    })}
  </div>
);
