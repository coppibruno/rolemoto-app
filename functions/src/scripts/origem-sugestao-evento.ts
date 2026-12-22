/**
 * SPEC 091 AP6 — eventos homologados da fila de sugestões antes do deploy não
 * guardam a origem. Este script grava `origemSugestao` neles, para o botão
 * "Este evento é seu?" aparecer (e a prova do cartaz ir para a fila do admin).
 * Uso: npx tsx src/scripts/origem-sugestao-evento.ts [--aplicar]
 */
import {firestore} from "../lib/firebase-admin";

const main = async () => {
  const aplicar = process.argv.includes("--aplicar");
  const snap = await firestore
    .collection("sugestoesEvento")
    .where("status", "==", "aprovada")
    .get();
  let total = 0;
  for (const doc of snap.docs) {
    const eventoId = doc.get("eventoId");
    if (typeof eventoId !== "string" || !eventoId) continue;
    const eventoRef = firestore.collection("eventos").doc(eventoId);
    const evento = await eventoRef.get();
    if (!evento.exists || evento.get("origemSugestao")) continue;
    const origem = {
      fonte: doc.get("fonte") === "motoclub" ? "motoclub" : "instagram",
      urlOrigem: String(doc.get("urlOrigem") ?? ""),
    };
    total += 1;
    console.log(`${aplicar ? "grava" : "gravaria"} ${eventoId} -> ${origem.urlOrigem}`);
    if (aplicar) await eventoRef.update({origemSugestao: origem});
  }
  console.log(`${total} evento(s)`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
