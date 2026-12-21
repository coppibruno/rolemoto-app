"use client";

import { useMemo } from "react";
import type { Malha, MunicipioMalha } from "@/lib/desbravado/desbravado";
import styles from "../ranking.module.css";

const LARGURA = 320;
const ALTURA = 240;
const MARGEM = 12;
const TAMANHO_FONTE = 7;
/** Largura estimada de um caractere, para não sobrepor nomes. */
const LARGURA_CHAR = TAMANHO_FONTE * 0.55;

type Rotulo = { nome: string; x: number; y: number; area: number };

/** Centro e área do maior anel do município (o "corpo", ignorando ilhas). */
const corpoDoMunicipio = (m: MunicipioMalha) => {
  let melhor: { minX: number; maxX: number; minY: number; maxY: number; area: number } | null = null;
  for (const poligono of m[6]) {
    const anel = poligono[0];
    if (!anel || anel.length < 6) continue;
    let minX = 180, maxX = -180, minY = 90, maxY = -90;
    for (let i = 0; i < anel.length; i += 2) {
      minX = Math.min(minX, anel[i]);
      maxX = Math.max(maxX, anel[i]);
      minY = Math.min(minY, anel[i + 1]);
      maxY = Math.max(maxY, anel[i + 1]);
    }
    const area = (maxX - minX) * (maxY - minY);
    if (!melhor || area > melhor.area) melhor = { minX, maxX, minY, maxY, area };
  }
  return melhor;
};

/**
 * Cidades pintadas com o nome em cima, no estilo dos mapas. Só áreas: o traçado de outra
 * pessoa nunca chega aqui. Nomes que se sobreporiam são omitidos (a lista abaixo tem todos).
 */
export const MapaAreasRodadas = ({ malha, municipios }: { malha: Malha; municipios: string[] }) => {
  const desenho = useMemo(() => {
    const codigos = new Set(municipios);
    const alvo = malha.m.filter((m) => codigos.has(m[0]));
    if (alvo.length === 0) return null;
    let minLng = 180, minLat = 90, maxLng = -180, maxLat = -90;
    for (const m of alvo) {
      minLng = Math.min(minLng, m[2]);
      maxLng = Math.max(maxLng, m[4]);
      minLat = Math.min(minLat, m[3]);
      maxLat = Math.max(maxLat, m[5]);
    }
    // Uma cidade sozinha ainda ganha uma moldura mínima (~1,2°).
    const MIN = 1.2;
    if (maxLng - minLng < MIN) {
      const meio = (minLng + maxLng) / 2;
      minLng = meio - MIN / 2;
      maxLng = meio + MIN / 2;
    }
    if (maxLat - minLat < MIN) {
      const meio = (minLat + maxLat) / 2;
      minLat = meio - MIN / 2;
      maxLat = meio + MIN / 2;
    }
    const fator = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
    const larguraGraus = (maxLng - minLng) * fator;
    const alturaGraus = maxLat - minLat;
    const escala = Math.min((LARGURA - 2 * MARGEM) / larguraGraus, (ALTURA - 2 * MARGEM) / alturaGraus);
    const dx = (LARGURA - larguraGraus * escala) / 2;
    const dy = (ALTURA - alturaGraus * escala) / 2;
    const x = (lng: number) => dx + (lng - minLng) * fator * escala;
    const y = (lat: number) => dy + (maxLat - lat) * escala;

    let caminho = "";
    const candidatos: Rotulo[] = [];
    for (const m of alvo) {
      for (const poligono of m[6]) {
        const anel = poligono[0];
        if (!anel) continue;
        const pts: string[] = [];
        for (let i = 0; i < anel.length; i += 2) {
          pts.push(`${x(anel[i]).toFixed(1)},${y(anel[i + 1]).toFixed(1)}`);
        }
        caminho += `M${pts.join("L")}Z`;
      }
      const corpo = corpoDoMunicipio(m);
      if (corpo && m[7]) {
        candidatos.push({
          nome: m[7],
          x: x((corpo.minX + corpo.maxX) / 2),
          y: y((corpo.minY + corpo.maxY) / 2),
          area: corpo.area,
        });
      }
    }
    // Maiores primeiro; um nome só entra se a caixa dele não bater em outro já colocado.
    candidatos.sort((a, b) => b.area - a.area);
    const colocados: (Rotulo & { w: number })[] = [];
    for (const c of candidatos) {
      const w = c.nome.length * LARGURA_CHAR;
      const bate = colocados.some(
        (o) =>
          Math.abs(o.x - c.x) < (o.w + w) / 2 + 1 && Math.abs(o.y - c.y) < TAMANHO_FONTE + 1,
      );
      if (!bate) colocados.push({ ...c, w });
    }
    return { caminho, rotulos: colocados };
  }, [malha, municipios]);

  if (!desenho) return null;
  return (
    <svg
      className={styles.mapaAreas}
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      role="img"
      aria-label="Cidades por onde a pessoa já rodou"
    >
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
