import type {DocumentSnapshot} from "firebase-admin/firestore";
import {FieldPath, FieldValue} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import type {Dispositivo, PlataformaDispositivo} from "../../types/dispositivo";
import {ehPlataformaDispositivo} from "../../types/dispositivo";
import type {DispositivoRepository} from "../interfaces/dispositivo.repository";
import {toIso} from "./mapper";

const COLECAO = "dispositivos";

/** Máximo de tokens ativos por uid; o restante (aparelhos mortos) é apagado. */
const TETO_TOKENS = 10;

const plataformaDe = (value: unknown): PlataformaDispositivo =>
  ehPlataformaDispositivo(value) ? value : "web";

const toDispositivo = (snap: DocumentSnapshot): Dispositivo => {
  const data = snap.data() ?? {};
  return {
    token: String(data.token ?? snap.id),
    uid: String(data.uid ?? ""),
    plataforma: plataformaDe(data.plataforma),
    ...(typeof data.sirene === "boolean" ? {sirene: data.sirene} : {}),
    ...(typeof data.sireneNativa === "boolean" ? {sireneNativa: data.sireneNativa} : {}),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
};

export class FirestoreDispositivoRepository implements DispositivoRepository {
  async upsert(
    uid: string,
    token: string,
    plataforma: PlataformaDispositivo = "web",
    sirene?: boolean,
    sireneNativa?: boolean,
  ): Promise<Dispositivo> {
    const ref = firestore.collection(COLECAO).doc(token);
    const snap = await ref.get();
    const payload: Record<string, unknown> = {
      token,
      uid,
      plataforma,
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (typeof sirene === "boolean") {
      payload.sirene = sirene;
    }
    if (typeof sireneNativa === "boolean") {
      payload.sireneNativa = sireneNativa;
    }
    if (!snap.exists) {
      payload.createdAt = FieldValue.serverTimestamp();
    }
    await ref.set(payload, {merge: true});
    const atualizado = await this.buscarPorToken(token);
    return atualizado as Dispositivo;
  }

  async buscarPorToken(token: string): Promise<Dispositivo | null> {
    const snap = await firestore.collection(COLECAO).doc(token).get();
    if (!snap.exists) {
      return null;
    }
    return toDispositivo(snap);
  }

  async listarPorUid(uid: string): Promise<Dispositivo[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("uid", "==", uid)
      .get();

    const ordenados = snap.docs
      .map((doc) => toDispositivo(doc))
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));

    const recentes = ordenados.slice(0, TETO_TOKENS);
    const restantes = ordenados.slice(TETO_TOKENS);
    await Promise.all(
      restantes.map((item) => this.removerPorToken(item.token)),
    );
    return recentes;
  }

  async removerPorToken(token: string): Promise<boolean> {
    const ref = firestore.collection(COLECAO).doc(token);
    const snap = await ref.get();
    if (!snap.exists) {
      return false;
    }
    await ref.delete();
    return true;
  }

  async listarUids(): Promise<string[]> {
    const uids = new Set<string>();
    const pagina = 400;
    let cursor: DocumentSnapshot | undefined;
    for (let i = 0; i < 50; i += 1) {
      let consulta = firestore
        .collection(COLECAO)
        .orderBy(FieldPath.documentId())
        .select("uid")
        .limit(pagina);
      if (cursor) {
        consulta = consulta.startAfter(cursor);
      }
      const snap = await consulta.get();
      snap.docs.forEach((doc) => {
        const uid = String(doc.get("uid") ?? "");
        if (uid) {
          uids.add(uid);
        }
      });
      if (snap.size < pagina) {
        break;
      }
      cursor = snap.docs[snap.docs.length - 1];
    }
    return [...uids];
  }

  async removerPorUid(uid: string): Promise<void> {
    const snap = await firestore
      .collection(COLECAO)
      .where("uid", "==", uid)
      .get();
    if (snap.empty) {
      return;
    }
    const batch = firestore.batch();
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
}
