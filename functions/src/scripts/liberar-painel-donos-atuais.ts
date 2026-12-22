/**
 * SPEC 092 AM15 (Q19) — libera o painel completo, sem validade, a todo negócio
 * que JÁ tem dono na data do deploy: `plano = {ativo: true, liberadoPor: "migracao"}`.
 * Quem virar dono depois segue a regra normal (o admin libera).
 * Uso: npx tsx src/scripts/liberar-painel-donos-atuais.ts [--aplicar]
 * Sem `--aplicar` só mostra o que faria. Roda uma vez, na data do deploy.
 */
import {firestore} from "../lib/firebase-admin";

const main = async () => {
  const aplicar = process.argv.includes("--aplicar");
  const snap = await firestore.collection("locais").where("donoId", ">", "").get();
  const agora = new Date().toISOString();
  let total = 0;
  for (const doc of snap.docs) {
    if (doc.get("plano.ativo") === true) continue;
    total += 1;
    console.log(`${aplicar ? "libera" : "liberaria"} ${doc.id} (${doc.get("nome")})`);
    if (aplicar) {
      await doc.ref.update({plano: {ativo: true, liberadoPor: "migracao", liberadoEm: agora}});
    }
  }
  console.log(`${total} negócio(s)`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
