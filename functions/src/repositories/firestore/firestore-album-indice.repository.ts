import {firestore} from "../../lib/firebase-admin";
import type {AlbumIndice} from "../../types/album-indice";
import type {AlbumIndiceRepository} from "../interfaces/album-indice.repository";

const COLECAO = "albuns";

const toAlbum = (id: string, data: FirebaseFirestore.DocumentData): AlbumIndice => ({
  id,
  autorId: String(data.autorId ?? ""),
  tipo: data.tipo === "role" ? "role" : "evento",
  alvoId: String(data.alvoId ?? ""),
  url: String(data.url ?? ""),
  createdAt: String(data.createdAt ?? ""),
});

export class FirestoreAlbumIndiceRepository implements AlbumIndiceRepository {
  async gravar(album: AlbumIndice): Promise<void> {
    const {id, ...dados} = album;
    await firestore.collection(COLECAO).doc(id).set(dados);
  }

  async remover(id: string): Promise<void> {
    await firestore.collection(COLECAO).doc(id).delete();
  }

  async buscarPorId(id: string): Promise<AlbumIndice | null> {
    if (!id || id.includes("/")) return null;
    const snap = await firestore.collection(COLECAO).doc(id).get();
    return snap.exists ? toAlbum(snap.id, snap.data() ?? {}) : null;
  }

  async listarPorAutor(autorId: string, limite: number): Promise<AlbumIndice[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("autorId", "==", autorId)
      .orderBy("createdAt", "desc")
      .limit(limite)
      .get();
    return snap.docs.map((doc) => toAlbum(doc.id, doc.data()));
  }
}
