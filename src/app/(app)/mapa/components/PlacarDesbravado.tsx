"use client";

import Link from "next/link";
import {
  textoPercentualEstado, ufsDoPlacar,
  textoPlacar,
  type DadosDesbravado,
} from "@/lib/desbravado/desbravado";
import styles from "../mapa.module.css";

type Props = {
  dados: DadosDesbravado | null;
  carregando: boolean;
  erro: boolean;
  onCompartilhar: () => void;
  onTentarDeNovo: () => void;
};


/** Placar fixo embaixo (E2): cidades · km · estados, % por estado e Compartilhar. */
export const PlacarDesbravado = ({ dados, carregando, erro, onCompartilhar, onTentarDeNovo }: Props) => {
  if (erro) {
    return (
      <aside className={styles.placar} data-card-mapa>
        <button type="button" className={styles.cardRetry} onClick={onTentarDeNovo}>
          Não foi possível carregar o seu mapa. Tentar de novo
        </button>
      </aside>
    );
  }
  if (carregando && !dados) {
    return (
      <aside className={styles.placar} data-card-mapa role="status">
        <p className={styles.placarTitulo}>Carregando o seu mapa…</p>
      </aside>
    );
  }
  if (!dados) return null;
  if (dados.placar.totalTracados === 0) {
    return (
      <aside className={styles.placar} data-card-mapa role="status">
        <p className={styles.placarTitulo}>Grave seu primeiro rolê para começar a pintar o mapa</p>
        <Link href="/gravar-role" className={styles.botaoPrimario}>
          Gravar meu rolê
        </Link>
      </aside>
    );
  }
  return (
    <aside className={styles.placar} data-card-mapa aria-label="Onde já rodei">
      <p className={styles.placarTitulo}>{textoPlacar(dados.placar)}</p>
      <ul className={styles.placarUfs}>
        {ufsDoPlacar(dados.placar.porEstado).map((uf) => (
          <li key={uf}>
            <strong>{textoPercentualEstado(dados.placar.porEstado, dados.placar.totaisEstado, uf)}</strong>
            <span>{uf}</span>
          </li>
        ))}
      </ul>
      <button type="button" className={styles.botaoPrimario} onClick={onCompartilhar}>
        <span className="material-symbols-outlined" aria-hidden>ios_share</span>
        Compartilhar
      </button>
    </aside>
  );
};
