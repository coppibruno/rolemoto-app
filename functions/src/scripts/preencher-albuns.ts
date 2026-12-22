/**
 * SPEC 091 AP14 — preenche a coleção `albuns` com os álbuns que já estavam dentro de
 * `eventos.albuns` e `roles.albuns`. Idempotente (id do documento = id do álbum).
 * Uso: npx tsx src/scripts/preencher-albuns.ts [--aplicar]
 * Sem `--aplicar` só mostra o que faria. Roda uma vez, na data do deploy.
 */
import {firestore} from "../lib/firebase-admin";

type Album = {id?: string; url?: string; createdAt?: string; criadoPor?: string};

const preencher = async (
  colecao: "eventos" | "roles",
  tipo: "evento" | "role",
  aplicar: boolean,
) => {
  const snap = await firestore.collection(colecao).where("ultimoAlbumEm", "!=", null).get();
  let total = 0;
  for (const doc of snap.docs) {
    const albuns = (doc.get("albuns") ?? []) as Album[];
    for (const a of albuns) {
      if (!a.id || !a.url || !a.criadoPor) continue;
      total += 1;
      console.log(`${aplicar ? "grava" : "gravaria"} ${tipo} ${doc.id} álbum ${a.id}`);
      if (aplicar) {
        await firestore.collection("albuns").doc(a.id).set({
          autorId: a.criadoPor,
          tipo,
          alvoId: doc.id,
          url: a.url,
          createdAt: a.createdAt ?? "",
        });
      }
    }
  }
  return total;
};

const main = async () => {
  const aplicar = process.argv.includes("--aplicar");
  const eventos = await preencher("eventos", "evento", aplicar);
  const roles = await preencher("roles", "role", aplicar);
  console.log(`${eventos} álbum(ns) de evento, ${roles} de rolê`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
