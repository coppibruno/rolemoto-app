/**
 * SPEC 076 CR6 — liga a marca "verificado para localização ao vivo".
 * Dry-run por padrão; `--aplicar` grava.
 *
 *   node scripts/liberar-localizacao-ao-vivo.mjs --email a@b.com --apelido kistnerkevin [--aplicar]
 *
 * Aponta para o emulador se FIRESTORE_EMULATOR_HOST estiver setado.
 */
import {createRequire} from "node:module";

const require = createRequire(new URL("../functions/package.json", import.meta.url));
const {initializeApp, getApps} = require("firebase-admin/app");
const {getFirestore, FieldValue} = require("firebase-admin/firestore");
const {getAuth} = require("firebase-admin/auth");

const args = process.argv.slice(2);
const pegar = (flag) => {
  const lista = [];
  args.forEach((a, i) => {
    if (a === flag && args[i + 1]) lista.push(args[i + 1]);
  });
  return lista;
};
const emails = pegar("--email");
const apelidos = pegar("--apelido");
const aplicar = args.includes("--aplicar");

if (!emails.length && !apelidos.length) {
  console.error("Informe --email e/ou --apelido.");
  process.exit(1);
}

if (!getApps().length) {
  initializeApp({projectId: process.env.GCLOUD_PROJECT ?? process.env.FIREBASE_PROJECT ?? "rolemoto-bc47f"});
}
const db = getFirestore();

const uids = new Set();
for (const email of emails) {
  try {
    uids.add((await getAuth().getUserByEmail(email)).uid);
  } catch {
    console.warn(`Sem conta para o e-mail ${email}`);
  }
}
for (const apelido of apelidos) {
  const limpo = apelido.replace(/^@/, "");
  const snap = await db.collection("users").where("apelido", "==", limpo).limit(2).get();
  if (snap.empty) console.warn(`Sem conta para o apelido ${limpo}`);
  snap.docs.forEach((d) => uids.add(d.id));
}

for (const uid of uids) {
  console.log(`${aplicar ? "LIBERANDO" : "[dry-run]"} ${uid}`);
  if (aplicar) {
    await db.collection("users").doc(uid).update({
      verificadoLocalizacaoAoVivo: true,
      verificadoLocalizacaoAoVivoEm: FieldValue.serverTimestamp(),
      verificadoLocalizacaoAoVivoPor: "script",
    });
  }
}
if (!aplicar) console.log("Nada gravado. Use --aplicar.");
