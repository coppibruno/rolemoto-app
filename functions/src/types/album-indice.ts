/**
 * SPEC 091 AP14 — coleção de apoio `albuns`: um documento por álbum (id = id do álbum),
 * para o Firestore achar "todos os álbuns do autor X". A fonte da verdade continua sendo
 * o array `albuns` do evento ou do rolê.
 */
export type TipoAlvoAlbum = "evento" | "role";

export interface AlbumIndice {
  id: string;
  autorId: string;
  tipo: TipoAlvoAlbum;
  /** Id do evento ou do rolê. */
  alvoId: string;
  url: string;
  createdAt: string;
}
