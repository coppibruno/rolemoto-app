#!/usr/bin/env node
/**
 * SPEC 082 (E2) — calcula `usuariosdesbravado/{uid}` para quem já gravou rolês antes da feature.
 * Idempotente: cada usuário é recalculado do zero a partir dos traçados, então rodar de novo
 * não duplica nada.
 *
 *   npm --prefix functions run build
 *   node scripts/backfill-desbravado.mjs              # só mostra o que faria (dry-run)
 *   node scripts/backfill-desbravado.mjs --executar   # grava
 *
 * Aponta para o Firestore do ambiente das credenciais (GOOGLE_APPLICATION_CREDENTIALS / ADC).
 * Para testar sem tocar produção: FIRESTORE_EMULATOR_HOST=127.0.0.1:8181 GCLOUD_PROJECT=demo-rolemoto.
 */
import {createRequire} from "node:module";
const require = createRequire(import.meta.url);
const {firestore} = require("../functions/lib/lib/firebase-admin");
const {calcularDesbravado} = require("../functions/lib/lib/desbravado");
const {recalcularDesbravado, lerTracadosDoUsuario} = require("../functions/lib/lib/desbravado-servico");

const executar = process.argv.includes("--executar");
const alvo = process.env.FIRESTORE_EMULATOR_HOST ?
  `emulador ${process.env.FIRESTORE_EMULATOR_HOST}` :
  `projeto ${process.env.GCLOUD_PROJECT ?? "(credenciais padrão)"}`;
console.log(`${executar ? "EXECUTANDO" : "DRY-RUN"} em ${alvo}`);

const snap = await firestore.collection("rolestelemetria").select("usuarioId").get();
const uids = [...new Set(snap.docs.map((d) => d.get("usuarioId")).filter(Boolean))];
console.log(`${snap.size} gravações de ${uids.length} usuários`);

let feitos = 0;
for (const uid of uids) {
  if (executar) {
    const r = await recalcularDesbravado(uid);
    console.log(`${uid}: ${r.municipios.length} cidades, ${r.kmTotal} km`);
  } else {
    const r = calcularDesbravado(await lerTracadosDoUsuario(uid));
    console.log(`${uid}: ${r.municipios.length} cidades, ${r.kmTotal} km (não gravado)`);
  }
  feitos += 1;
}
console.log(`${feitos} usuários ${executar ? "gravados" : "calculados"}.`);
process.exit(0);
