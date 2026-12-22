/**
 * SPEC 091 AP10 item 14 — uploads de flyer (`eventos/capas/{uid}/...`) com mais
 * de 7 dias que nenhum evento nem série usa como capa são apagados do Storage.
 * Uso: npx tsx src/scripts/limpar-flyers-orfaos.ts [--aplicar]
 * Sem `--aplicar` só lista. Pode virar tarefa agendada (Cloud Scheduler) depois.
 */
import {adminStorage, firestore} from "../lib/firebase-admin";

const SETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;

const caminhoDaUrl = (url: unknown): string | null => {
  if (typeof url !== "string") return null;
  const indice = url.indexOf("/o/");
  if (indice < 0) return null;
  try {
    return decodeURIComponent(url.slice(indice + 3).split("?")[0]);
  } catch {
    return null;
  }
};

const main = async () => {
  const aplicar = process.argv.includes("--aplicar");
  const emUso = new Set<string>();
  for (const colecao of ["eventos", "seriesEvento"]) {
    const snap = await firestore.collection(colecao).select("fotoCapaUrl").get();
    for (const doc of snap.docs) {
      const caminho = caminhoDaUrl(doc.get("fotoCapaUrl"));
      if (caminho) emUso.add(caminho);
    }
  }
  const [arquivos] = await adminStorage.bucket().getFiles({prefix: "eventos/capas/"});
  let total = 0;
  for (const arquivo of arquivos) {
    const criado = Date.parse(String(arquivo.metadata.timeCreated ?? ""));
    if (!Number.isFinite(criado) || Date.now() - criado < SETE_DIAS_MS) continue;
    if (emUso.has(arquivo.name)) continue;
    total += 1;
    console.log(`${aplicar ? "apaga" : "apagaria"} ${arquivo.name}`);
    if (aplicar) await arquivo.delete({ignoreNotFound: true});
  }
  console.log(`${total} arquivo(s)`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
