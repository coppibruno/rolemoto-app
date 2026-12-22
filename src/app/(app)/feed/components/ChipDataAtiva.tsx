"use client";

import { OPCOES_QUANDO } from "../constants";
import { formatarDataCurta } from "../formatar-horario";
import type { FiltroQuando } from "../types";
import styles from "../feed.module.css";

type Props = {
  quando: FiltroQuando | null;
  onLimpar: () => void;
};

const rotuloQuando = (quando: FiltroQuando | null): string => {
  if (!quando) return "Qualquer data";
  if (typeof quando === "object") return formatarDataCurta(quando.iso);
  return OPCOES_QUANDO.find((o) => o.valor === quando)?.label ?? "Próximos";
};

/**
 * SPEC 093 AB9 — o filtro de data vale para Rolês e Eventos, mas é escolhido lá.
 * Nas outras abas este chip avisa que há data ativa e deixa limpar.
 */
export const ChipDataAtiva = ({ quando, onLimpar }: Props) => (
  <section className={styles.chips} aria-label="Filtro de data ativo">
    <button type="button" className={`${styles.chip} ${styles.chipAtivo}`} onClick={onLimpar}>
      <span className="material-symbols-outlined" aria-hidden>
        calendar_month
      </span>
      Rolês e eventos: {rotuloQuando(quando)}
      <span className={styles.chipLimpar}>Limpar</span>
    </button>
  </section>
);
