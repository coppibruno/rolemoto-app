import {FieldPath, FieldValue} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import type {
  AlvoContador,
  ContadorDiarioRepository,
  DiaContador,
} from "../interfaces/contador-diario.repository";

const METRICAS = "metricas";
const CONTROLE = "metricasControle";
const LIMITE_DIAS = 400;

export class FirestoreContadorDiarioRepository implements ContadorDiarioRepository {
  async registrar(
    alvo: AlvoContador,
    tipo: string,
    ymd: string,
    chaveUnica?: string | null,
  ): Promise<boolean> {
    const pai = firestore.collection(alvo.colecao).doc(alvo.id);
    const diaRef = pai.collection(METRICAS).doc(ymd);
    if (!chaveUnica) {
      await diaRef.set({[tipo]: FieldValue.increment(1)}, {merge: true});
      return true;
    }
    const controleRef = pai.collection(CONTROLE).doc(chaveUnica);
    return firestore.runTransaction(async (tx) => {
      const controle = await tx.get(controleRef);
      if (controle.exists) return false;
      tx.set(controleRef, {tipo, ymd, createdAt: FieldValue.serverTimestamp()});
      tx.set(diaRef, {[tipo]: FieldValue.increment(1)}, {merge: true});
      return true;
    });
  }

  async listar(alvo: AlvoContador, desdeYmd: string): Promise<DiaContador[]> {
    const snap = await firestore
      .collection(alvo.colecao)
      .doc(alvo.id)
      .collection(METRICAS)
      .where(FieldPath.documentId(), ">=", desdeYmd)
      .orderBy(FieldPath.documentId())
      .limit(LIMITE_DIAS)
      .get();
    return snap.docs.map((doc) => {
      const contagens: Record<string, number> = {};
      for (const [chave, valor] of Object.entries(doc.data())) {
        if (typeof valor === "number") contagens[chave] = valor;
      }
      return {ymd: doc.id, contagens};
    });
  }
}
