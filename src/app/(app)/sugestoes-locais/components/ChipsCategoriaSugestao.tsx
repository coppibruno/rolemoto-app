"use client";

import { OPCOES_CATEGORIA_SERVICO } from "@/lib/categoria-servico";
import type { CategoriaCatalogo, TipoLocal } from "@/types/local";
import { OPCOES_CATEGORIA } from "../../locais/constants";
import styles from "../sugestoes-locais.module.css";

type Props = {
  valor: CategoriaCatalogo;
  onChange: (valor: CategoriaCatalogo) => void;
  desabilitado?: boolean;
  tipo?: TipoLocal;
};

export const ChipsCategoriaSugestao = ({
  valor,
  onChange,
  desabilitado,
  tipo = "local",
}: Props) => {
  const opcoes: { valor: CategoriaCatalogo; label: string }[] =
    tipo === "servico" ? OPCOES_CATEGORIA_SERVICO : OPCOES_CATEGORIA;
  return (
    <div
      className={styles.chips}
      role="radiogroup"
      aria-label={tipo === "servico" ? "Categoria do serviço" : "Categoria do local"}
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
  );
};
