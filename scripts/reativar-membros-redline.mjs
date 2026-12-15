/**
 * Reativa no Grupo REDLINE RIDERS os membros do "Redline Riders Club" arquivado
 * em 15/12/2026 (motivo "arquivado"). Quem saiu/foi removido antes fica de fora.
 *   node scripts/reativar-membros-redline.mjs            # dry-run
 *   node scripts/reativar-membros-redline.mjs --executar
 */
import {createRequire} from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const {initializeApp, getApps} = require("firebase-admin/app");
const {getFirestore, FieldValue} = require("firebase-admin/firestore");

const ANTIGO = "D6tQ36A3cN5k1X1671K7";
const NOVO = "RQpL3xwdSMti1nmSA8xA";
const executar = process.argv.includes("--executar");
if (!getApps().length) initializeApp({projectId: "rolemoto-bc47f"});
const db = getFirestore();

const novoSnap = await db.collection("motoclubes").doc(NOVO).get();
const novo = novoSnap.data();
if (!novo || novo.tipo !== "grupo" || novo.status !== "ativo") throw new Error("Grupo novo inesperado");

const antigos = (await db.collection("membrosmotoclube").where("motoclubeId", "==", ANTIGO)
  .where("motivoEncerramento", "==", "arquivado").get()).docs;
const jaNoNovo = new Set((await db.collection("membrosmotoclube").where("motoclubeId", "==", NOVO)
  .where("status", "==", "ativo").get()).docs.map((d) => d.get("usuarioId")));

const alvos = antigos.map((d) => d.data()).filter((m) => !jaNoNovo.has(m.usuarioId));
console.log(`arquivados: ${antigos.length}; já no grupo: ${jaNoNovo.size}; a reativar: ${alvos.length}`);

const resumo = {
  id: NOVO, slug: novo.slug, nome: novo.nome, sigla: novo.sigla,
  brasaoUrl: novo.brasaoUrl ?? "", papel: "membro", cargo: null,
};
for (const m of alvos) {
  const uref = db.collection("users").doc(m.usuarioId);
  const u = (await uref.get()).data();
  if (!u) { console.log("SEM USUÁRIO", m.usuarioId); continue; }
  const outros = (u.grupos ?? []).filter((g) => g.id !== NOVO);
  console.log(`${m.nomeBusca} | users.motoclube=${u.motoclube?.id ?? null} | grupos=${outros.length}`);
  if (!executar) continue;
  await db.collection("membrosmotoclube").doc(`${NOVO}_${m.usuarioId}`).set({
    motoclubeId: NOVO, usuarioId: m.usuarioId, papel: "membro", cargo: null, status: "ativo",
    motivoEncerramento: null, entrouEm: m.entrouEm, encerradoEm: null,
    nomeBusca: m.nomeBusca, chatSilenciado: false,
  });
  const campos = {grupos: [...outros, resumo]};
  if (u.motoclube?.id === ANTIGO) campos.motoclube = null;
  await uref.update(campos);
}
if (executar) {
  const total = (await db.collection("membrosmotoclube").where("motoclubeId", "==", NOVO)
    .where("status", "==", "ativo").get()).size;
  await db.collection("motoclubes").doc(NOVO).update({totalMembros: total, updatedAt: FieldValue.serverTimestamp()});
  console.log("EXECUTADO; totalMembros =", total);
} else console.log("DRY-RUN (use --executar)");
