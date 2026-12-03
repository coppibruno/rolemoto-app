import {firestore} from "../../lib/firebase-admin";
import type {ConfigRepository} from "../interfaces/config.repository";

const COLECAO = "config";

export class FirestoreConfigRepository implements ConfigRepository {
  async ler(doc: string): Promise<Record<string, unknown> | null> {
    const snap = await firestore.collection(COLECAO).doc(doc).get();
    if (!snap.exists) {
      return null;
    }
    return snap.data() ?? {};
  }
}
