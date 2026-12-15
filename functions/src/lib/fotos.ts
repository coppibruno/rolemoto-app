import {haversineKm} from "./geo";
import {bateBuscaEvento} from "./feed-filtros";
import type {AlbumEvento, Evento} from "../types/evento";
import type {Role} from "../types/role";

/** Lista da aba Fotos (SPEC 087): um item por álbum, mais recente primeiro. */

export const LIMITE_PAGINA_FOTOS = 20;
export const LIMITE_EVENTOS_FOTOS = 100;

type Origem = {lat: number; lng: number; raioKm?: 25 | 50 | 100} | null;

export type TipoFonteFoto = "evento" | "role";

/** Evento ou rolê que tem álbum. */
export type FonteFoto = {
  tipo: TipoFonteFoto;
  id: string;
  titulo: string;
  capaUrl: string;
  dataInicio: string;
  lat: number;
  lng: number;
  /** Nome do ponto exibido no card (cidade/local). */
  cidade: string;
  albuns: AlbumEvento[];
  bate: (q: string) => boolean;
};

export const deEvento = (evento: Evento): FonteFoto => ({
  tipo: "evento",
  id: evento.id,
  titulo: evento.titulo,
  capaUrl: evento.fotoCapaUrl,
  dataInicio: evento.dataHoraAbertura,
  lat: evento.local.lat,
  lng: evento.local.lng,
  cidade: evento.local.nome,
  albuns: evento.albuns,
  bate: (q) => bateBuscaEvento(evento, q),
});

const contem = (texto: string, termo: string) => texto.toLowerCase().includes(termo.toLowerCase());

/** Só rolê aberto e público chega aqui (quem chama filtra). */
export const deRole = (role: Role): FonteFoto => ({
  tipo: "role",
  id: role.id,
  titulo: role.titulo,
  capaUrl: role.fotoCapaUrl,
  dataInicio: role.dataHoraSaida,
  lat: role.localSaida.lat,
  lng: role.localSaida.lng,
  cidade: role.localSaida.nome || role.localSaida.endereco,
  albuns: role.albuns ?? [],
  bate: (q) =>
    contem(role.titulo, q) || contem(role.descricao, q) ||
    contem(role.localSaida.nome, q) || contem(role.localSaida.endereco, q) ||
    contem(role.destinoFinal.nome, q) || contem(role.destinoFinal.endereco, q),
});

export type AlbumFoto = {
  albumId: string;
  url: string;
  createdAt: string;
  criadoPor: string;
  fonte: FonteFoto;
  distanciaKm: number | null;
};

export const achatarAlbuns = (
  fontes: FonteFoto[],
  origem: Origem,
  q?: string,
): AlbumFoto[] => {
  const itens: AlbumFoto[] = [];
  for (const fonte of fontes) {
    if (fonte.albuns.length === 0) continue;
    const distanciaKm = origem ?
      Math.round(haversineKm(origem.lat, origem.lng, fonte.lat, fonte.lng)) :
      null;
    if (origem?.raioKm !== undefined && distanciaKm !== null && distanciaKm > origem.raioKm) {
      continue;
    }
    if (q && !fonte.bate(q)) continue;
    for (const album of fonte.albuns) {
      itens.push({
        albumId: album.id,
        url: album.url,
        createdAt: album.createdAt,
        criadoPor: album.criadoPor,
        fonte,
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
