"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { urlClube } from "@/lib/motoclube";
import { hrefRanking } from "@/lib/conquistas";
import { usePinosRanking, type PontoRanking } from "@/app/(app)/ranking/hooks/usePinosRanking";
import rankingStyles from "@/app/(app)/ranking/ranking.module.css";
import type { PaginaMotoclube } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";

const LinhaPonto = ({ ponto, clubeId }: { ponto: PontoRanking; clubeId: string }) => {
  const trecho = ponto.tipo === "trecho";
  return (
    <Link
      href={`${hrefRanking(ponto.id)}?clube=${encodeURIComponent(clubeId)}`}
      className={rankingStyles.linhaPino}
    >
      <span
        className={`material-symbols-outlined ${rankingStyles.iconePino} ${
          ponto.feito ? "" : rankingStyles.iconeApagado
        }`}
        aria-hidden
      >
        {trecho ? "flag" : "military_tech"}
      </span>
      <span className={rankingStyles.textosPino}>
        <span className={rankingStyles.nomePino}>{ponto.nome}</span>
        <span className={rankingStyles.metaPino}>
          {trecho ? "Trecho · menor tempo" : "Pino · mais rápido"}
        </span>
      </span>
      <span className="material-symbols-outlined" aria-hidden>
        chevron_right
      </span>
    </Link>
  );
};

/** Destaques de velocidade entre os membros do clube ou grupo (só para quem é membro). */
export const TelaDestaquesClube = ({ slug }: { slug: string }) => {
  const [pagina, setPagina] = useState<PaginaMotoclube | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");
  const { pinos, carregando, erro, recarregar } = usePinosRanking();

  useEffect(() => {
    let vivo = true;
    motoclubeService
      .pagina(slug)
      .then((p) => {
        if (!vivo) return;
        setPagina(p);
        setEstado("ok");
      })
      .catch(() => vivo && setEstado("erro"));
    return () => {
      vivo = false;
    };
  }, [slug]);

  const membro = pagina?.meuPapel != null;

  return (
    <div className={rankingStyles.tela}>
      <header className={rankingStyles.cabecalho}>
        <Link href={urlClube(slug)} className={rankingStyles.botaoVoltar} aria-label="Voltar">
          <span className="material-symbols-outlined">arrow_back</span>
        </Link>
        <h1 className={rankingStyles.titulo}>Destaques</h1>
        <span className={rankingStyles.espaco} aria-hidden />
      </header>
      {estado === "carregando" ? <p className={rankingStyles.aviso}>Carregando…</p> : null}
      {estado === "erro" ? (
        <p className={rankingStyles.aviso}>Não foi possível abrir os destaques.</p>
      ) : null}
      {estado === "ok" && pagina && !membro ? (
        <p className={rankingStyles.aviso}>Só os membros veem os destaques de {pagina.nome}.</p>
      ) : null}
      {estado === "ok" && pagina && membro ? (
        <>
          <p className={rankingStyles.intro}>
            Compare suas passagens com os membros de <strong>{pagina.nome}</strong>. No{" "}
            <strong>pino</strong> vence quem passou mais rápido. No <strong>trecho</strong> vence
            quem foi de A até B em menos tempo.
          </p>
          {carregando ? <p className={rankingStyles.aviso}>Carregando…</p> : null}
          {erro ? (
            <div className={rankingStyles.erro}>
              <p>{erro}</p>
              <button type="button" onClick={() => void recarregar()}>
                Tentar de novo
              </button>
            </div>
          ) : null}
          {!carregando && !erro && pinos.length === 0 ? (
            <p className={rankingStyles.aviso}>Nenhum ponto cadastrado ainda.</p>
          ) : null}
          {pinos.length > 0 ? (
            <ul className={rankingStyles.lista}>
              {pinos.map((ponto) => (
                <li key={ponto.id}>
                  <LinhaPonto ponto={ponto} clubeId={pagina.id} />
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
    </div>
  );
};
