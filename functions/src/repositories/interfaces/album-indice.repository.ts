import type {AlbumIndice} from "../../types/album-indice";

export interface AlbumIndiceRepository {
  /** Grava (ou regrava) o índice do álbum. */
  gravar(album: AlbumIndice): Promise<void>;
  remover(id: string): Promise<void>;
  buscarPorId(id: string): Promise<AlbumIndice | null>;
  /** Mais recentes primeiro. */
  listarPorAutor(autorId: string, limite: number): Promise<AlbumIndice[]>;
}
