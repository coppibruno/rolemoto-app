"use client";

import Link from "next/link";
import { hrefRanking } from "@/lib/conquistas";
import { usePinosRanking, type FiltroRanking, type PontoRanking } from "../hooks/usePinosRanking";
import { CabecalhoRanking } from "./CabecalhoRanking";
import styles from "../ranking.module.css";

const FILTROS: { valor: FiltroRanking; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "pino", rotulo: "Pinos" },
  { valor: "trecho", rotulo: "Trechos" },
];

const VAZIO_FILTRO: Record<FiltroRanking, string> = {
  todos: "Nenhum ponto cadastrado ainda.",
  pino: "Nenhum pino ainda.",
  trecho: "Nenhum trecho ainda.",
};

const LinhaPonto = ({ ponto }: { ponto: PontoRanking }) => {
  const trecho = ponto.tipo === "trecho";
  return (
    <Link href={hrefRanking(ponto.id)} className={styles.linhaPino}>
      <span
        className={`material-symbols-outlined ${styles.iconePino} ${
          ponto.feito ? "" : styles.iconeApagado
        }`}
        aria-hidden
      >
        {trecho ? "flag" : "military_tech"}
      </span>
      <span className={styles.textosPino}>
        <span className={styles.nomePino}>{ponto.nome}</span>
        <span className={styles.metaPino}>
          {trecho ? "Trecho · menor tempo" : "Pino · mais rápido"}
        </span>
      </span>
      <span className="material-symbols-outlined" aria-hidden>
        chevron_right
      </span>
    </Link>
  );
};

export const TelaMeusDestaques = () => {
  const { pinos, total, filtro, setFiltro, carregando, erro, recarregar } = usePinosRanking();
  const feitos = pinos.filter((p) => p.feito);
  const paraFazer = pinos.filter((p) => !p.feito);

  return (
    <div className={styles.tela}>
      <CabecalhoRanking titulo="Meus destaques" hrefVoltar="/ranking" />
      <p className={styles.intro}>
        Suas passagens de velocidade. Compare com os membros do seu clube ou grupo. No <strong>pino</strong> vence quem passou mais rápido. No{" "}
        <strong>trecho</strong> vence quem foi de A até B em menos tempo.
      </p>
      <div className={styles.chips} role="tablist" aria-label="Filtrar pontos">
        {FILTROS.map((f) => (
          <button
            key={f.valor}
            type="button"
            role="tab"
            aria-selected={filtro === f.valor}
            className={`${styles.chip} ${filtro === f.valor ? styles.chipAtivo : ""}`}
            onClick={() => setFiltro(f.valor)}
          >
            {f.rotulo}
          </button>
        ))}
      </div>
      {carregando ? <p className={styles.aviso}>Carregando…</p> : null}
      {erro ? (
        <div className={styles.erro}>
          <p>{erro}</p>
          <button type="button" onClick={() => void recarregar()}>
            Tentar de novo
          </button>
        </div>
      ) : null}
      {!carregando && !erro && pinos.length === 0 ? (
        <p className={styles.aviso}>{total === 0 ? VAZIO_FILTRO.todos : VAZIO_FILTRO[filtro]}</p>
      ) : null}
      {feitos.length > 0 ? (
        <section className={styles.secao}>
          <h2 className={styles.tituloSecao}>Onde você já passou</h2>
          <ul className={styles.lista}>
            {feitos.map((ponto) => (
              <li key={ponto.id}>
                <LinhaPonto ponto={ponto} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {paraFazer.length > 0 ? (
        <section className={styles.secao}>
          <h2 className={styles.tituloSecao}>Para fazer</h2>
          <p className={styles.dica}>Grave o rolê pelo app e passe por eles para entrar nos destaques.</p>
          <ul className={styles.lista}>
            {paraFazer.map((ponto) => (
              <li key={ponto.id}>
                <LinhaPonto ponto={ponto} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
};
