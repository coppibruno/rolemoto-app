"use client";

import Link from "next/link";
import { usePlacarRanking } from "../hooks/usePlacarRanking";
import { CabecalhoRanking } from "./CabecalhoRanking";
import { LinhaPlacar } from "./LinhaPlacar";
import styles from "../ranking.module.css";

type Props = {
  conquistaId: string;
  /** Clube ou grupo do placar; sem ele vale o primeiro da pessoa. */
  clubeId?: string;
};

export const TelaPlacar = ({ conquistaId, clubeId }: Props) => {
  const { placar, carregando, erro, naoEncontrado, recarregar } =
    usePlacarRanking(conquistaId, clubeId);
  const clube = placar?.clube ?? null;
  const clubes = placar?.clubes ?? [];
  const comPosicao = placar?.itens.filter((i) => i.posicao !== null) ?? [];
  const semPosicao = placar?.itens.filter((i) => i.posicao === null) ?? [];
  const trecho = placar?.conquista.tipo === "trecho";

  return (
    <div className={styles.tela}>
      <CabecalhoRanking
        titulo={placar?.conquista.nome ?? "Destaques"}
        hrefVoltar={clube ? `/motoclubes/${encodeURIComponent(clube.slug)}/destaques` : "/ranking/meus-destaques"}
      />
      {clubes.length > 1 ? (
        <div className={styles.chips} role="tablist" aria-label="Clube ou grupo">
          {clubes.map((c) => (
            <Link
              key={c.id}
              href={`/ranking/${encodeURIComponent(conquistaId)}?clube=${encodeURIComponent(c.id)}`}
              replace
              role="tab"
              aria-selected={clube?.id === c.id}
              className={`${styles.chip} ${clube?.id === c.id ? styles.chipAtivo : ""}`}
            >
              {c.sigla || c.nome}
            </Link>
          ))}
        </div>
      ) : null}
      {placar && !carregando ? (
        <p className={styles.subtituloPlacar}>
          <span className="material-symbols-outlined" aria-hidden>
            {trecho ? "flag" : "military_tech"}
          </span>
          {trecho ? "Trecho A → B · menor tempo vence" : "Pino · maior velocidade vence"}
        </p>
      ) : null}
      {carregando ? <p className={styles.aviso}>Carregando…</p> : null}
      {erro ? (
        <div className={styles.erro}>
          <p>{erro}</p>
          <button type="button" onClick={() => void recarregar()}>
            Tentar de novo
          </button>
        </div>
      ) : null}
      {naoEncontrado ? (
        <div className={styles.vazio}>
          <p>Este ponto não está no ranking</p>
          <Link href="/ranking/meus-destaques">Ver pontos</Link>
        </div>
      ) : null}
      {placar && !carregando && !clube ? (
        <div className={styles.vazio}>
          <p>Entre num clube ou grupo para comparar suas passagens com os membros.</p>
          <Link href="/motoclubes">Ver clubes e grupos</Link>
        </div>
      ) : null}
      {placar && !carregando && clube ? (
        <>
          {clube ? <p className={styles.dica}>Destaques de {clube.nome}</p> : null}
          {comPosicao.length > 0 ? (
            <ol className={styles.lista} aria-label={`Ranking de ${placar.conquista.nome}`}>
              {comPosicao.map((item) => (
                <li key={item.uid}>
                  <LinhaPlacar item={item} trecho={trecho} />
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.aviso}>
              {trecho
                ? "Ninguém do clube fez este trecho"
                : "Ninguém do clube carimbou este ponto"}
            </p>
          )}
          {semPosicao.length > 0 ? (
            <>
              {comPosicao.length > 0 ? (
                <div className={styles.separador} role="presentation" />
              ) : null}
              <ul className={styles.lista}>
                {semPosicao.map((item) => (
                  <li key={item.uid}>
                    <LinhaPlacar item={item} trecho={trecho} />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
};
