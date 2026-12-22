/**
 * SPEC 091 AP4 — opcional: remove o campo `fotografoId` dos eventos antigos.
 * O app já o ignora; este script só limpa o banco. Os álbuns publicados ficam.
 * Uso: npx tsx src/scripts/limpar-fotografo-evento.ts [--aplicar]
 */
import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "../lib/firebase-admin";

const main = async () => {
  const aplicar = process.argv.includes("--aplicar");
  const snap = await firestore.collection("eventos").get();
  let total = 0;
  for (const doc of snap.docs) {
    if (doc.get("fotografoId") === undefined) continue;
    total += 1;
    console.log(`${aplicar ? "limpa" : "limparia"} ${doc.id}`);
    if (aplicar) await doc.ref.update({fotografoId: FieldValue.delete()});
  }
  console.log(`${total} evento(s)`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
