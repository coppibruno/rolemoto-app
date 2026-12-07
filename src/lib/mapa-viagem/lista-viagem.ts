import type { Localizacao } from "@/types/role";
import type { PontoNomeado } from "./tipos";
import { distanciaKm, type Coord } from "./viagem";

export type TipoItemViagem = "saida" | "parada" | "destino" | "posto" | "cidade";

export type ItemViagem = {
  chave: string;
  tipo: TipoItemViagem;
  marca: string;
  titulo: string;
  subtitulo: string;
  distanciaKm: number | null;
};

export const LIMITE_LUGARES = 30;

const distanciaAte = (posicao: Coord | null, p: Coord): number | null =>
  posicao ? distanciaKm(posicao, p) : null;

/** Marca do ponto no mapa: "S", número da parada ou "D". Sem saída, a contagem começa em 1. */
export const marcaDoPonto = (indice: number, total: number, semSaida = false): string => {
  if (indice === total - 1) return "D";
  if (semSaida) return String(indice + 1);
  return indice === 0 ? "S" : String(indice);
};

/**
 * Saída, paradas e destino na ordem do plano; com GPS, cada um ganha a distância.
 * `semSaida`: rolê fechado e piloto não aceito — os pontos já vêm sem a saída.
 */
export const planoDaViagem = (
  pontos: Localizacao[],
  posicao: Coord | null,
  semSaida = false,
): ItemViagem[] =>
  pontos.map((p, i) => {
    const ultimo = i === pontos.length - 1;
    const tipo: TipoItemViagem =
      ultimo ? "destino" : i === 0 && !semSaida ? "saida" : "parada";
    const marca = marcaDoPonto(i, pontos.length, semSaida);
    const nome = p.nome.trim();
    return {
      chave: `plano-${i}`,
      tipo,
      marca,
      titulo: nome || p.endereco,
      subtitulo: nome ? p.endereco : tipo === "saida" ? "Saída" : tipo === "destino" ? "Destino" : `Parada ${marca}`,
      distanciaKm: distanciaAte(posicao, p),
    };
  });

/** Postos e cidades do pacote: com GPS, os mais perto primeiro. */
export const lugaresDoPacote = (
  postos: PontoNomeado[],
  cidades: PontoNomeado[],
  posicao: Coord | null,
  limite: number = LIMITE_LUGARES,
): ItemViagem[] => {
  const itens: ItemViagem[] = [
    ...cidades.map((c, i) => ({
      chave: `cidade-${i}`,
      tipo: "cidade" as const,
      marca: "",
      titulo: c.nome,
      subtitulo: "Cidade",
      distanciaKm: distanciaAte(posicao, c),
    })),
    ...postos.map((p, i) => ({
      chave: `posto-${i}`,
      tipo: "posto" as const,
      marca: "P",
      titulo: p.nome,
      subtitulo: "Posto",
      distanciaKm: distanciaAte(posicao, p),
    })),
  ];
  if (posicao) itens.sort((a, b) => (a.distanciaKm ?? 0) - (b.distanciaKm ?? 0));
  return itens.slice(0, limite);
};
