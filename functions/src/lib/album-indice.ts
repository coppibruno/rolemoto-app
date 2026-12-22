import {albumIndiceRepository} from "../repositories";
import type {AlbumIndice} from "../types/album-indice";
import {erroDe, log} from "./log";

/** SPEC 091 AP14 — mantém a coleção `albuns`. Falha só vira aviso: o álbum já foi gravado. */
export const gravarIndiceAlbum = async (album: AlbumIndice): Promise<void> => {
  try {
    await albumIndiceRepository.gravar(album);
  } catch (error) {
    log.warn("Album", "Falha ao gravar índice do álbum", {albumId: album.id, ...erroDe(error)});
  }
};

export const removerIndiceAlbum = async (id: string): Promise<void> => {
  try {
    await albumIndiceRepository.remover(id);
  } catch (error) {
    log.warn("Album", "Falha ao remover índice do álbum", {albumId: id, ...erroDe(error)});
  }
};
