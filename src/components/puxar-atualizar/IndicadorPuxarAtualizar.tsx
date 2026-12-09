"use client";

import { LIMIAR_PUXAR } from "@/hooks/usePuxarParaAtualizar";
import styles from "./indicador-puxar-atualizar.module.css";

type Props = {
  puxada: number;
  arrastando: boolean;
  atualizando: boolean;
};

/** Faixa que abre no topo da lista enquanto o piloto puxa para atualizar. */
export const IndicadorPuxarAtualizar = ({ puxada, arrastando, atualizando }: Props) => {
  const fracao = Math.min(1, puxada / LIMIAR_PUXAR);
  const pronto = fracao >= 1;
  return (
    <div
      className={arrastando ? `${styles.faixa} ${styles.faixaArrastando}` : styles.faixa}
      style={{ height: puxada }}
      aria-hidden={!atualizando}
      role={atualizando ? "status" : undefined}
      aria-label={atualizando ? "Atualizando" : undefined}
      data-puxar-atualizar=""
    >
      <span
        className={atualizando ? `${styles.roda} ${styles.rodaGirando}` : styles.roda}
        style={
          atualizando
            ? undefined
            : {
              opacity: fracao,
              transform: `rotate(${fracao * 270}deg) scale(${0.6 + fracao * 0.4})`,
              borderTopColor: pronto ? "var(--primary-container)" : undefined,
            }
        }
      />
    </div>
  );
};
