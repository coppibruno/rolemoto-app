import {haversineKm} from "./geo";
import {bateBuscaEvento} from "./feed-filtros";
import type {Evento} from "../types/evento";

/** Lista da aba Fotos (SPEC 087): um item por álbum, mais recente primeiro. */

export const LIMITE_PAGINA_FOTOS = 20;
export const LIMITE_EVENTOS_FOTOS = 100;

type Origem = {lat: number; lng: number; raioKm?: 25 | 50 | 100} | null;

export type AlbumFoto = {
  albumId: string;
  url: string;
  createdAt: string;
  criadoPor: string;
  evento: Evento;
  distanciaKm: number | null;
};

export const achatarAlbuns = (
  eventos: Evento[],
  origem: Origem,
  q?: string,
): AlbumFoto[] => {
  const itens: AlbumFoto[] = [];
  for (const evento of eventos) {
    if (evento.albuns.length === 0) continue;
    const distanciaKm = origem ?
      Math.round(haversineKm(origem.lat, origem.lng, evento.local.lat, evento.local.lng)) :
      null;
    if (origem?.raioKm !== undefined && distanciaKm !== null && distanciaKm > origem.raioKm) {
      continue;
    }
    if (q && !bateBuscaEvento(evento, q)) continue;
    for (const album of evento.albuns) {
      itens.push({
        albumId: album.id,
        url: album.url,
        createdAt: album.createdAt,
        criadoPor: album.criadoPor,
        evento,
        distanciaKm,
      });
    }
  }
  return itens.sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt) || b.albumId.localeCompare(a.albumId));
};

export const cursorDe = (item: Pick<AlbumFoto, "createdAt" | "albumId">): string =>
  `${item.createdAt}|${item.albumId}`;

/** `cursor` = `createdAt|albumId` do último item entregue. Inválido → `undefined`. */
export const paginarFotos = <T extends AlbumFoto>(
  itens: T[],
  cursor: string | null,
  limite = LIMITE_PAGINA_FOTOS,
): {pagina: T[]; proximoCursor: string | null} | undefined => {
  let inicio = 0;
  if (cursor) {
    const [createdAt, albumId] = cursor.split("|");
    if (!createdAt || !albumId) return undefined;
    inicio = itens.findIndex((i) => i.createdAt === createdAt && i.albumId === albumId);
    if (inicio < 0) {
      // O álbum do cursor sumiu: segue a partir do primeiro mais antigo.
      inicio = itens.findIndex((i) => cursorDe(i) < cursor);
      if (inicio < 0) return {pagina: [], proximoCursor: null};
    } else {
      inicio += 1;
    }
  }
  const pagina = itens.slice(inicio, inicio + limite);
  const temMais = inicio + limite < itens.length;
  const ultimo = pagina[pagina.length - 1];
  return {pagina, proximoCursor: temMais && ultimo ? cursorDe(ultimo) : null};
};
