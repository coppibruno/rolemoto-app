/**
 * Transforma o perfil de quem faleceu em homenagem ("Em memória de").
 * Dry-run por padrão; `--aplicar` grava. `--desfazer` volta ao perfil normal.
 *
 *   node scripts/marcar-em-memoria.mjs --uid <uid> [--desfazer] [--aplicar]
 *
 * Aponta para o emulador se FIRESTORE_EMULATOR_HOST estiver setado.
 */
import {createRequire} from "node:module";

const require = createRequire(new URL("../functions/package.json", import.meta.url));
const {initializeApp} = require("firebase-admin/app");
const {getFirestore, FieldValue} = require("firebase-admin/firestore");

const args = process.argv.slice(2);
const uid = args.includes("--uid") ? args[args.indexOf("--uid") + 1] : "";
const desfazer = args.includes("--desfazer");
const aplicar = args.includes("--aplicar");

if (!uid || uid.startsWith("--")) {
  console.error("Informe --uid.");
  process.exit(1);
}

initializeApp({projectId: process.env.GCLOUD_PROJECT ?? "rolemoto-bc47f"});
const ref = getFirestore().collection("users").doc(uid);
const snap = await ref.get();
if (!snap.exists) {
  console.error(`Sem conta para o uid ${uid}`);
  process.exit(1);
}

const {nome, apelido, emMemoria} = snap.data();
console.log(`${nome} (@${apelido}) — emMemoria: ${emMemoria === true} → ${!desfazer}`);
if (aplicar) {
  await ref.update({emMemoria: desfazer ? FieldValue.delete() : true});
  console.log("Gravado.");
} else {
  console.log("Nada gravado. Use --aplicar.");
}
