/**
 * SPEC 086 §9 — migra os clubes para `tipo` (motoclube | grupo) e cria o chat.
 *
 *   node scripts/migrar-clube-tipo-grupo.mjs               # --dry-run (padrão): só imprime
 *   node scripts/migrar-clube-tipo-grupo.mjs --executar    # grava
 *
 * Passos: (1) clubes sem `tipo` viram `motoclube` com `chatAberto: false`;
 * (2) "Clube | Off-Road / Trilha" e "RidersBnu" viram `grupo` e os membros ativos
 * trocam `users.motoclube` por `users.grupos`; (3) cria `chat/estado` vazio onde
 * não existe. Ninguém vira admin. Idempotente. Se algum dos dois nomes não tiver
 * exatamente 1 resultado, não grava nada.
 * Aponta para o emulador se FIRESTORE_EMULATOR_HOST estiver setado.
 */
import {createRequire} from "node:module";

const require = createRequire(new URL("../functions/package.json", import.meta.url));
const {initializeApp, getApps} = require("firebase-admin/app");
const {getFirestore} = require("firebase-admin/firestore");

const NOMES_GRUPO = ["Clube | Off-Road / Trilha", "RidersBnu"];
const executar = process.argv.includes("--executar");

if (!getApps().length) {
  initializeApp({projectId: process.env.GCLOUD_PROJECT ?? "rolemoto-bc47f"});
}
const db = getFirestore();

const resumo = (id, c, m) => ({
  id,
  slug: c.slug,
  nome: c.nome,
  sigla: c.sigla,
  brasaoUrl: c.brasaoUrl ?? "",
  papel: m?.papel ?? "membro",
  cargo: m?.cargo ?? null,
});

const clubes = (await db.collection("motoclubes").get()).docs;

// 2. Os dois nomes precisam existir uma única vez.
const alvos = new Map();
let erro = false;
for (const nome of NOMES_GRUPO) {
  const achados = clubes.filter((d) => d.get("nome") === nome);
  console.log(`"${nome}": ${achados.length} resultado(s)${achados.map((d) => ` [${d.id} ${d.get("slug")}]`).join("")}`);
  if (achados.length !== 1) erro = true;
  else alvos.set(achados[0].id, nome);
}
if (erro) {
  console.error("Abortado: cada nome precisa ter exatamente 1 clube. Nada foi gravado.");
  process.exit(1);
}

let marcados = 0;
let estados = 0;
const usuariosAlterados = new Set();
const convertidos = [];

for (const doc of clubes) {
  const c = doc.data();
  const grupo = alvos.has(doc.id);
  const tipoNovo = grupo ? "grupo" : (c.tipo ?? "motoclube");
  const patch = {};
  if (c.tipo !== tipoNovo) patch.tipo = tipoNovo;
  if (typeof c.chatAberto !== "boolean") patch.chatAberto = false;
  if (Object.keys(patch).length > 0) {
    marcados += 1;
    if (executar) await doc.ref.update(patch);
  }

  const estadoRef = doc.ref.collection("chat").doc("estado");
  if (!(await estadoRef.get()).exists) {
    estados += 1;
    if (executar) {
      await estadoRef.set({
        ultimaMensagemEm: null,
        ultimaMensagemTexto: "",
        ultimaMensagemAutorId: null,
        ultimaMensagemTipo: null,
        ultimoAvisoId: null,
        ultimoAvisoEm: null,
        avisosHoje: {data: "", total: 0},
      });
    }
  }

  if (!grupo) continue;
  const membros = (await db.collection("membrosmotoclube")
    .where("motoclubeId", "==", doc.id).where("status", "==", "ativo").get()).docs;
  convertidos.push({id: doc.id, slug: c.slug, membros: membros.length});
  for (const m of membros) {
    const uref = db.collection("users").doc(m.get("usuarioId"));
    const u = await uref.get();
    if (!u.exists) continue;
    const grupos = (Array.isArray(u.get("grupos")) ? u.get("grupos") : []).filter((g) => g.id !== doc.id);
    grupos.push(resumo(doc.id, c, m.data()));
    const dados = {grupos};
    if (u.get("motoclube")?.id === doc.id) dados.motoclube = null;
    usuariosAlterados.add(uref.id);
    if (executar) await uref.update(dados);
  }
}

console.log(executar ? "\nEXECUTADO" : "\nDRY-RUN (nada foi gravado; use --executar)");
console.log(`Clubes marcados (tipo/chatAberto): ${marcados}`);
console.log(`chat/estado criados: ${estados}`);
console.log("Convertidos em grupo:", JSON.stringify(convertidos));
console.log(`Usuários alterados: ${usuariosAlterados.size}`);
