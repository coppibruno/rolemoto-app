import {apelidoExibicao} from "./apelido";
import {TETO_RODA_RANKING} from "../types/conquista";
import type {ItemRanking, TipoConquista, UsuarioConquista} from "../types/conquista";

export type PessoaRanking = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
};

export type EntradaRanking = {
  tokenUid: string;
  carimbos: UsuarioConquista[];
  pessoas: PessoaRanking[];
  /** Ausente = pino (velocidade desc). Trecho ordena pelo menor tempo (SPEC 077). */
  tipo?: TipoConquista;
  /**
   * Trecho: distância única para a média de todos (`distanciaReferenciaKm`).
   * Ausente ou `null`, cada um mostra a média do próprio traçado.
   */
  distanciaReferenciaKm?: number | null;
};

const umaCasa = (n: number): number => Math.round(n * 10) / 10;

/**
 * Distância do trecho para a média do placar: a mediana do que cada passagem
 * mediu no próprio traçado (média × tempo). A medida individual varia algumas
 * dezenas de metros (círculos de A/B e um ponto de GPS a cada ~2 s); com ela o
 * 1º podia aparecer com média menor que o 2º. Com uma distância só, menor
 * tempo é sempre maior média. `null` sem nenhuma passagem com média.
 */
export const distanciaReferenciaKm = (carimbos: UsuarioConquista[]): number | null => {
  const km = carimbos
    .map((c) => {
      const media = c.velocidadeMediaKmh;
      const tempo = c.tempoSegundos;
      if (typeof media !== "number" || !Number.isFinite(media) || media <= 0) return null;
      if (typeof tempo !== "number" || !Number.isFinite(tempo) || tempo <= 0) return null;
      return media * (tempo / 3600);
    })
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  if (km.length === 0) return null;
  const meio = Math.floor(km.length / 2);
  return km.length % 2 === 1 ? km[meio] : (km[meio - 1] + km[meio]) / 2;
};

const mediaDoPlacar = (c: UsuarioConquista, referenciaKm: number | null): number | null => {
  const tempo = c.tempoSegundos ?? 0;
  if (referenciaKm !== null && referenciaKm > 0 && tempo > 0) {
    return umaCasa(referenciaKm / (tempo / 3600));
  }
  return c.velocidadeMediaKmh ?? null;
};

/** Seguidos já em `createdAt` desc; o próprio uid não ocupa vaga no teto. */
export const cortarRoda = (tokenUid: string, seguidos: string[]): string[] => {
  const roda: string[] = [];
  const vistos = new Set<string>([tokenUid]);
  for (const uid of seguidos) {
    if (roda.length >= TETO_RODA_RANKING) break;
    if (!uid || vistos.has(uid)) continue;
    vistos.add(uid);
    roda.push(uid);
  }
  return [tokenUid, ...roda];
};

/**
 * Placar da SPEC 058 §7.1: velocidade desc, `recordeEm` asc, uid asc.
 * No trecho (SPEC 077 §5.5), tempo asc no lugar da velocidade.
 * Seguido sem `users` sai. O token sem carimbo fecha a lista sem posição.
 */
export const montarRanking = ({
  tokenUid,
  carimbos,
  pessoas,
  tipo = "pino",
  distanciaReferenciaKm: referenciaKm = null,
}: EntradaRanking): ItemRanking[] => {
  const trecho = tipo === "trecho";
  const porUid = new Map(pessoas.map((p) => [p.uid, p]));
  const comCarimbo = carimbos
    .filter((c) => c.usuarioId === tokenUid || porUid.has(c.usuarioId))
    .filter((c) => !trecho || (Number.isFinite(c.tempoSegundos) && (c.tempoSegundos ?? 0) > 0))
    .map((c) => ({...c, velocidadeMaxKmh: umaCasa(c.velocidadeMaxKmh)}))
    .sort((a, b) => {
      if (trecho) {
        const diff = (a.tempoSegundos ?? 0) - (b.tempoSegundos ?? 0);
        if (diff !== 0) return diff;
      } else if (a.velocidadeMaxKmh !== b.velocidadeMaxKmh) {
        return b.velocidadeMaxKmh - a.velocidadeMaxKmh;
      }
      const tempo = Date.parse(a.recordeEm) - Date.parse(b.recordeEm);
      if (tempo !== 0 && Number.isFinite(tempo)) return tempo;
      if (a.usuarioId === b.usuarioId) return 0;
      return a.usuarioId < b.usuarioId ? -1 : 1;
    });

  const linha = (uid: string): Omit<ItemRanking, "posicao" | "velocidadeMaxKmh"> => {
    const pessoa = porUid.get(uid);
    return {
      uid,
      apelido: apelidoExibicao(pessoa),
      fotoUrl: pessoa?.fotoUrl ?? "",
      eu: uid === tokenUid,
    };
  };

  const itens: ItemRanking[] = comCarimbo.map((c, i) => ({
    posicao: i + 1,
    ...linha(c.usuarioId),
    ...(trecho ?
      {
        velocidadeMaxKmh: null,
        tempoSegundos: c.tempoSegundos ?? null,
        velocidadeMediaKmh: mediaDoPlacar(c, referenciaKm),
      } :
      {velocidadeMaxKmh: c.velocidadeMaxKmh}),
  }));

  if (!comCarimbo.some((c) => c.usuarioId === tokenUid)) {
    itens.push({
      posicao: null,
      ...linha(tokenUid),
      velocidadeMaxKmh: null,
      ...(trecho ? {tempoSegundos: null, velocidadeMediaKmh: null} : {}),
    });
  }
  return itens;
};
