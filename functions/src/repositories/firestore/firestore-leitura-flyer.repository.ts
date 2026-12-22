import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import type {LeituraFlyerRepository} from "../interfaces/leitura-flyer.repository";

const COLECAO = "leiturasFlyer";

const idDoDia = (uid: string, ymd: string): string => `${uid}_${ymd}`;

export class FirestoreLeituraFlyerRepository implements LeituraFlyerRepository {
  async usadasNoDia(uid: string, ymd: string): Promise<number> {
    const snap = await firestore.collection(COLECAO).doc(idDoDia(uid, ymd)).get();
    const total = snap.get("total");
    return typeof total === "number" ? total : 0;
  }

  async registrar(uid: string, ymd: string): Promise<number> {
    const ref = firestore.collection(COLECAO).doc(idDoDia(uid, ymd));
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const atual = typeof snap.get("total") === "number" ? snap.get("total") as number : 0;
      tx.set(
        ref,
        {uid, ymd, total: atual + 1, atualizadoEm: FieldValue.serverTimestamp()},
        {merge: true},
      );
      return atual + 1;
    });
  }
}
