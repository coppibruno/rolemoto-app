"use client";

import { useState, type PointerEvent } from "react";
import styles from "../metricas.module.css";

type Ponto = { dia: string; valor: number };

type Props = {
  titulo: string;
  /** Número em destaque quando nada está selecionado. */
  destaque: number;
  /** Legenda do número em destaque (ex.: "no período"). */
  legendaDestaque: string;
  pontos: Ponto[];
  forma?: "barras" | "linha";
  observacao?: string;
};

const L = 320;
const A = 120;
const TOPO = 6;

const diaCurto = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
const numero = (n: number) => n.toLocaleString("pt-BR");

/** Série diária de uma métrica — barras (contagem) ou linha (acumulado). Toque/hover mostra o dia. */
export const GraficoDiario = ({
  titulo,
  destaque,
  legendaDestaque,
  pontos,
  forma = "barras",
  observacao,
}: Props) => {
  const [ativo, setAtivo] = useState<number | null>(null);
  const n = pontos.length;
  const valores = pontos.map((p) => p.valor);
  const max = Math.max(1, ...valores);
  const min = forma === "linha" ? Math.min(...valores) : 0;
  const faixa = Math.max(1, max - min);
  const passo = L / Math.max(1, n);
  const y = (v: number) => A - ((v - min) / faixa) * (A - TOPO);

  const selecionar = (e: PointerEvent<SVGSVGElement>) => {
    const caixa = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - caixa.left) / caixa.width) * n);
    setAtivo(Math.min(n - 1, Math.max(0, i)));
  };

  const selecionado = ativo !== null ? pontos[ativo] : null;
  const gap = n > 45 ? 1 : 2;

  return (
    <section className={styles.cartao} aria-label={titulo}>
      <div className={styles.cartaoTopo}>
        <h2 className={styles.cartaoTitulo}>{titulo}</h2>
        <span className={styles.escala}>máx {numero(max)}</span>
      </div>
      <p className={styles.destaque}>
        <strong>{numero(selecionado ? selecionado.valor : destaque)}</strong>
        <span>{selecionado ? diaCurto(selecionado.dia) : legendaDestaque}</span>
      </p>
      <svg
        className={styles.grafico}
        viewBox={`0 0 ${L} ${A}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${titulo}, ${n} dias`}
        onPointerMove={selecionar}
        onPointerDown={selecionar}
        onPointerLeave={() => setAtivo(null)}
      >
        <line x1={0} x2={L} y1={A - 0.5} y2={A - 0.5} className={styles.base} />
        {forma === "barras" ? (
          pontos.map((p, i) => {
            if (p.valor <= 0) return null;
            const topo = y(p.valor);
            return (
              <rect
                key={p.dia}
                x={i * passo + gap / 2}
                y={topo}
                width={Math.max(1, passo - gap)}
                height={A - topo}
                rx={n > 45 ? 0.5 : 2}
                className={ativo === null || ativo === i ? styles.barra : styles.barraApagada}
              />
            );
          })
        ) : (
          <>
            <path
              className={styles.area}
              d={`M0 ${A} ${pontos.map((p, i) => `L${i * passo + passo / 2} ${y(p.valor)}`).join(" ")} L${L} ${A} Z`}
            />
            <polyline
              className={styles.linha}
              points={pontos.map((p, i) => `${i * passo + passo / 2},${y(p.valor)}`).join(" ")}
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
        {ativo !== null ? (
          <line
            x1={ativo * passo + passo / 2}
            x2={ativo * passo + passo / 2}
            y1={0}
            y2={A}
            className={styles.mira}
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
      </svg>
      <div className={styles.eixo}>
        <span>{n ? diaCurto(pontos[0].dia) : ""}</span>
        <span>{n ? diaCurto(pontos[n - 1].dia) : ""}</span>
      </div>
      {observacao ? <p className={styles.observacao}>{observacao}</p> : null}
    </section>
  );
};
