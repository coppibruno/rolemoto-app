"use client";

import { CHIPS_PEDIDO } from "@/lib/organizador";
import type { PermissaoOrganizador } from "@/types/organizador";
import styles from "../organizador.module.css";

type Props = {
  /** Chips que podem ser marcados (os que a pessoa ainda não tem nem pediu). */
  disponiveis: readonly PermissaoOrganizador[];
  marcados: readonly PermissaoOrganizador[];
  onAlternar: (permissao: PermissaoOrganizador) => void;
  desabilitado?: boolean;
  legenda: string;
};

/** SPEC 091 AP5 — "O que você quer publicar?": mais de um chip pode ficar marcado. */
export const ChipsPedido = ({ disponiveis, marcados, onAlternar, desabilitado, legenda }: Props) => (
  <fieldset className={styles.chips} disabled={desabilitado}>
    <legend className={styles.tituloSecao}>{legenda}</legend>
    {CHIPS_PEDIDO.filter((c) => disponiveis.includes(c.permissao)).map((chip) => {
      const ativo = marcados.includes(chip.permissao);
      return (
        <button
          key={chip.permissao}
          type="button"
          role="checkbox"
          aria-checked={ativo}
          className={`${styles.chip} ${ativo ? styles.chipAtivo : ""}`}
          onClick={() => onAlternar(chip.permissao)}
        >
          <span className="material-symbols-outlined" aria-hidden>
            {ativo ? "check_circle" : chip.icone}
          </span>
          {chip.rotulo}
        </button>
      );
    })}
  </fieldset>
);
