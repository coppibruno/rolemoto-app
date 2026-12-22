/**
 * SPEC 091 AP3 — locais e serviços cadastrados por organizador (não admin) que
 * ficaram sem `donoId` passam a ter `donoId = criadorId`.
 * Uso: npx tsx src/scripts/dono-locais-sem-dono.ts [--aplicar]
 * Sem `--aplicar` só mostra o que faria. Não rodar em produção sem conferir a lista.
 */
import {firestore} from "../lib/firebase-admin";

const main = async () => {
  const aplicar = process.argv.includes("--aplicar");
  const snap = await firestore.collection("locais").get();
  const admins = new Map<string, boolean>();
  const ehAdmin = async (uid: string): Promise<boolean> => {
    if (!admins.has(uid)) {
      const usuario = await firestore.collection("users").doc(uid).get();
      admins.set(uid, usuario.exists && usuario.get("admin") === true);
    }
    return admins.get(uid) === true;
  };
  let total = 0;
  for (const doc of snap.docs) {
    const donoId = doc.get("donoId");
    const criadorId = doc.get("criadorId");
    if (typeof donoId === "string" && donoId) continue;
    if (typeof criadorId !== "string" || !criadorId) continue;
    const usuario = await firestore.collection("users").doc(criadorId).get();
    if (!usuario.exists || await ehAdmin(criadorId)) continue;
    total += 1;
    console.log(
      `${aplicar ? "grava" : "gravaria"} ${doc.id} (${doc.get("nome")}) donoId=${criadorId}`,
    );
    if (aplicar) await doc.ref.update({donoId: criadorId});
  }
  console.log(`${total} negócio(s)`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
