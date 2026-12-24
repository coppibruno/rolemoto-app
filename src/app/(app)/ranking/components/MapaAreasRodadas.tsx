"use client";

import { useMemo } from "react";
import type { Malha } from "@/lib/desbravado/desbravado";
import {
  LARGURA,
  PROPORCAO,
  TAMANHO_FONTE,
  desenharAreasRodadas,
  posicionarNomes,
} from "@/lib/desbravado/desenho-areas";
import type { RegiaoExterior } from "@/types/ranking-publico";
import { useZoomMapa } from "../hooks/useZoomMapa";
import styles from "../ranking.module.css";

type Desenho = NonNullable<ReturnType<typeof desenharAreasRodadas>>;

const MapaComZoom = ({ desenho }: { desenho: Desenho }) => {
  const { visao, vendoTudo, noMaximo, mexido, aproximar, afastar, alternarTudo, gestos } = useZoomMapa(
    desenho.inicial,
    desenho.total,
    PROPORCAO,
  );
  const escala = visao.w / LARGURA;
  return (
    <div className={styles.mapaComZoom}>
      <svg
        className={`${styles.mapaAreas} ${mexido ? styles.mapaArrastavel : ""}`}
        viewBox={`${visao.x} ${visao.y} ${visao.w} ${visao.w * PROPORCAO}`}
        role="img"
        aria-label="Lugares por onde a pessoa já rodou"
        {...gestos}
      >
        <path d={desenho.caminhoFundo} className={styles.areaFundo} />
        <path d={desenho.caminho} className={styles.areaPintada} />
        {posicionarNomes(desenho.candidatos, visao).map((r, i) => (
          <text
            key={`${r.nome}-${i}`}
            x={r.x}
            y={r.y}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={TAMANHO_FONTE * escala}
            strokeWidth={1.6 * escala}
            className={styles.nomeCidade}
          >
            {r.nome}
          </text>
        ))}
      </svg>
      <div className={styles.controlesMapa}>
        <button type="button" aria-label="Afastar o mapa" disabled={vendoTudo} onClick={afastar}>
          −
        </button>
        <button type="button" className={styles.controleTexto} onClick={alternarTudo}>
          {vendoTudo ? "Só onde rodou" : "Ver tudo"}
        </button>
        <button type="button" aria-label="Aproximar o mapa" disabled={noMaximo} onClick={aproximar}>
          +
        </button>
      </div>
    </div>
  );
};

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

  return desenho ? <MapaComZoom desenho={desenho} /> : null;
};
