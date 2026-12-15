/**
 * SPEC 087 — grava `ultimoAlbumEm` nos eventos que já têm álbum.
 * Uso: npx tsx src/scripts/backfill-ultimo-album.ts [--aplicar]
 * Sem `--aplicar` só mostra o que faria.
 */
import {firestore} from "../lib/firebase-admin";

const toIso = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (v && typeof (v as {toDate?: unknown}).toDate === "function") {
    return (v as {toDate: () => Date}).toDate().toISOString();
  }
  return "";
};

const main = async () => {
  const aplicar = process.argv.includes("--aplicar");
  const snap = await firestore.collection("eventos").get();
  let total = 0;
  for (const doc of snap.docs) {
    const bruto = doc.get("albuns");
    const albuns = Array.isArray(bruto) ? bruto as {createdAt: unknown}[] : [];
    const maior = albuns.map((a) => toIso(a.createdAt)).filter(Boolean).sort().pop() ?? null;
    if (maior && doc.get("ultimoAlbumEm") !== maior) {
      total += 1;
      console.log(`${aplicar ? "grava" : "gravaria"} ${doc.id} -> ${maior}`);
      if (aplicar) await doc.ref.update({ultimoAlbumEm: maior});
    }
  }
  console.log(`${total} evento(s)`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
