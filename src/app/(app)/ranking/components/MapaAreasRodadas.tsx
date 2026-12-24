"use client";

import { useMemo } from "react";
import type { Malha } from "@/lib/desbravado/desbravado";
import { ALTURA, LARGURA, TAMANHO_FONTE, desenharAreasRodadas } from "@/lib/desbravado/desenho-areas";
import type { RegiaoExterior } from "@/types/ranking-publico";
import styles from "../ranking.module.css";

/**
 * Cidades rodadas em laranja forte sobre o estado (ou província de fora) inteiro em tom claro. Só áreas: o traçado de outra
 * pessoa nunca chega aqui. Nomes que se sobreporiam são omitidos (a lista abaixo tem todos).
 */
export const MapaAreasRodadas = ({
  malha,
  municipios,
  exterior,
}: {
  malha: Malha;
  municipios: string[];
  exterior?: RegiaoExterior[];
}) => {
  const desenho = useMemo(
    () => desenharAreasRodadas(malha, municipios, exterior),
    [malha, municipios, exterior],
  );

  if (!desenho) return null;
  return (
    <svg
      className={styles.mapaAreas}
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      role="img"
      aria-label="Lugares por onde a pessoa já rodou"
    >
      <path d={desenho.caminhoFundo} className={styles.areaFundo} />
      <path d={desenho.caminho} className={styles.areaPintada} />
      {desenho.rotulos.map((r) => (
        <text
          key={`${r.nome}-${r.x.toFixed(0)}-${r.y.toFixed(0)}`}
          x={r.x}
          y={r.y}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={TAMANHO_FONTE}
          className={styles.nomeCidade}
        >
          {r.nome}
        </text>
      ))}
    </svg>
  );
};
