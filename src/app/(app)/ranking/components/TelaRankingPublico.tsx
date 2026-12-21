"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FolhaBandeiras } from "@/components/bandeiras/FolhaBandeiras";
import { MiniaturaBandeira } from "@/components/bandeiras/MiniaturaBandeira";
import { medalhasDoRanking, type Medalha } from "@/lib/ranking-publico";
import type { ItemRankingPublico, TipoRankingPublico } from "@/types/ranking-publico";
import { useRankingPublico } from "../hooks/useRankingPublico";
import { CabecalhoRanking } from "./CabecalhoRanking";
import styles from "../ranking.module.css";

const ABAS: { valor: TipoRankingPublico; rotulo: string; dica: string }[] = [
  { valor: "km", rotulo: "Km rodados", dica: "Quem mais rodou de moto gravando pelo app." },
  { valor: "paises", rotulo: "Países", dica: "Quem conheceu mais países sobre duas rodas." },
  {
    valor: "cidades",
    rotulo: "Cidades",
    dica: "Quem conheceu mais cidades do Brasil. Conta município por onde o traçado passou.",
  },
];

const VAZIO: Record<TipoRankingPublico, string> = {
  km: "Ninguém gravou um rolê ainda.",
  paises: "Ninguém gravou um rolê ainda.",
  cidades: "Ninguém gravou um rolê ainda.",
};

const formatarValor = (tipo: TipoRankingPublico, valor: number): string => {
  if (tipo === "km") return `${Math.round(valor).toLocaleString("pt-BR")} km`;
  if (tipo === "paises") return `${valor} ${valor === 1 ? "país" : "países"}`;
  return `${valor.toLocaleString("pt-BR")} ${valor === 1 ? "cidade" : "cidades"}`;
};

/** Quantas bandeirinhas cabem na linha antes do "+N". */
const MAX_BANDEIRAS = 6;

const FaixaBandeiras = ({
  item,
  titulo,
}: {
  item: ItemRankingPublico;
  titulo: string;
}) => {
  const [aberta, setAberta] = useState(false);
  if (item.bandeiras.length === 0) return null;
  const visiveis = item.bandeiras.slice(0, MAX_BANDEIRAS);
  const excedentes = item.bandeiras.length - visiveis.length;
  return (
    <div className={styles.faixaBandeirasRank}>
      {visiveis.map((b) => (
        <MiniaturaBandeira key={b.codigo} codigo={b.codigo} nome={b.nome} altura={22} />
      ))}
      {excedentes > 0 ? (
        <button
          type="button"
          className={styles.maisBandeiras}
          aria-label={`Ver todas as ${item.bandeiras.length} bandeiras de ${item.apelido}`}
          onClick={() => setAberta(true)}
        >
          +{excedentes}
        </button>
      ) : null}
      {aberta ? (
        <FolhaBandeiras
          titulo={`${titulo} de ${item.apelido}`}
          bandeiras={item.bandeiras}
          onFechar={() => setAberta(false)}
        />
      ) : null}
    </div>
  );
};

const MEDALHAS: Record<Medalha, { icone: string; rotulo: string; classe: string }> = {
  diamante: { icone: "diamond", rotulo: "Diamante, 1º lugar", classe: styles.medalhaDiamante },
  ouro: { icone: "workspace_premium", rotulo: "Ouro, 2º lugar", classe: styles.medalhaOuro },
  bronze: { icone: "workspace_premium", rotulo: "Bronze, 3º lugar", classe: styles.medalhaBronze },
};

const Linha = ({
  item,
  tipo,
  medalha,
}: {
  item: ItemRankingPublico;
  tipo: TipoRankingPublico;
  medalha?: Medalha;
}) => (
  <div className={item.eu ? `${styles.cartaoRank} ${styles.linhaEu}` : styles.cartaoRank}>
    <Link
      href={`/ranking/pessoa/${encodeURIComponent(item.uid)}`}
      className={styles.linhaRank}
    >
      {medalha ? (
        <span
          className={`material-symbols-outlined ${styles.medalha} ${MEDALHAS[medalha].classe}`}
          role="img"
          aria-label={MEDALHAS[medalha].rotulo}
        >
          {MEDALHAS[medalha].icone}
        </span>
      ) : (
        <span className={styles.posicao}>{item.posicao}</span>
      )}
      {item.fotoUrl ? (
        <img src={item.fotoUrl} alt="" className={styles.foto} referrerPolicy="no-referrer" />
      ) : (
        <span className={styles.fotoVazia} aria-hidden>
          <span className="material-symbols-outlined">person</span>
        </span>
      )}
      <span className={styles.textosLinha}>
        <span className={styles.apelido}>{item.apelido}</span>
        {item.eu ? <span className={styles.voce}>Você</span> : null}
      </span>
      <span className={styles.velocidade}>{formatarValor(tipo, item.valor)}</span>
    </Link>
    <FaixaBandeiras item={item} titulo={tipo === "paises" ? "Países" : "Estados"} />
  </div>
);

/** Rankings públicos sem velocidade. Todos os pilotos entram, seguindo ou não. */
export const TelaRankingPublico = () => {
  const [tipo, setTipo] = useState<TipoRankingPublico>("km");
  const { ranking, carregando, erro, recarregar } = useRankingPublico(tipo);
  const aba = ABAS.find((a) => a.valor === tipo) ?? ABAS[0];
  const medalhas = useMemo(() => medalhasDoRanking(ranking?.itens ?? []), [ranking]);

  return (
    <div className={styles.tela}>
      <CabecalhoRanking titulo="Ranking" hrefVoltar="/perfil" />
      <Link href="/ranking/meus-destaques" className={styles.botaoDestaques}>
        <span className="material-symbols-outlined" aria-hidden>
          emoji_events
        </span>
        Meus destaques
      </Link>
      <div className={styles.chips} role="tablist" aria-label="Tipo de ranking">
        {ABAS.map((a) => (
          <button
            key={a.valor}
            type="button"
            role="tab"
            aria-selected={tipo === a.valor}
            className={`${styles.chip} ${tipo === a.valor ? styles.chipAtivo : ""}`}
            onClick={() => setTipo(a.valor)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      <p className={styles.intro}>{aba.dica} Toque numa pessoa para ver por onde ela já rodou.</p>
      {carregando ? <p className={styles.aviso}>Carregando…</p> : null}
      {erro ? (
        <div className={styles.erro}>
          <p>{erro}</p>
          <button type="button" onClick={() => void recarregar()}>
            Tentar de novo
          </button>
        </div>
      ) : null}
      {ranking && !carregando ? (
        <>
          {ranking.itens.length === 0 ? <p className={styles.aviso}>{VAZIO[tipo]}</p> : null}
          {ranking.itens.length > 0 ? (
            <ol className={styles.lista} aria-label={`Ranking de ${aba.rotulo}`}>
              {ranking.itens.map((item) => (
                <li key={item.uid}>
                  <Linha item={item} tipo={tipo} medalha={medalhas.get(item.uid)} />
                </li>
              ))}
            </ol>
          ) : null}
          {ranking.eu ? (
            <>
              <div className={styles.separador} role="presentation" />
              <p className={styles.minhaPosicao}>
                Você está em <strong>{ranking.eu.posicao}º</strong> com{" "}
                <strong>{formatarValor(tipo, ranking.eu.valor)}</strong>
              </p>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
};
