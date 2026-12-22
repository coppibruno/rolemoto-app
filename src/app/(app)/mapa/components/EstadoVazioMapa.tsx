"use client";

import Link from "next/link";
import styles from "../mapa.module.css";

type Props = {
  dias: number;
  podeAmpliar: boolean;
  /** Algum tipo está desligado: oferece "Mostrar tudo" (SPEC 092 AM8). */
  filtrado?: boolean;
  onMostrarTudo?: () => void;
  onAmpliar: () => void;
  /** Próxima janela (20, 30 ou 60 dias); `null` quando já está no máximo. */
  proximaJanela: number | null;
  onMaisDias: () => void;
};

/** Raio vazio (Q21), com a saída de ampliar o raio ou o período. */
export const EstadoVazioMapa = ({ dias, podeAmpliar, filtrado = false, onMostrarTudo, onAmpliar, proximaJanela, onMaisDias }: Props) => (
  <div className={styles.vazio} role="status">
    <p className={styles.vazioTitulo}>Nada por aqui nos próximos {dias} dias</p>
    <div className={styles.vazioAcoes}>
      {filtrado && onMostrarTudo ? (
        <button type="button" className={styles.botaoPrimario} onClick={onMostrarTudo}>
          Mostrar tudo
        </button>
      ) : null}
      {proximaJanela ? (
        <button type="button" className={styles.botaoPrimario} onClick={onMaisDias}>
          Ver {proximaJanela} dias
        </button>
      ) : null}
      {podeAmpliar ? (
        <button
          type="button"
          className={proximaJanela ? styles.botaoSecundario : styles.botaoPrimario}
          onClick={onAmpliar}
        >
          Ampliar raio
        </button>
      ) : null}
      <Link href="/criar-role" className={styles.botaoSecundario}>
        Criar rolê
      </Link>
    </div>
  </div>
);
