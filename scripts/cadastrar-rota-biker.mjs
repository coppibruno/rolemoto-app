#!/usr/bin/env node
/**
 * SPEC 082 — cadastra os monumentos da Rota Biker como LOCAIS marcados (`rotaBiker: true`,
 * `rotaBikerNumero`), em `scripts/dados/rota-biker.json`. Só entram os de `status: "ok"`.
 * Idempotente: o id é `rota-biker-NN`; quem já existe é pulado (não sobrescreve foto nem avaliação).
 *
 *   npm --prefix functions run build
 *   node scripts/cadastrar-rota-biker.mjs                       # dry-run: só lista o que faria
 *   node scripts/cadastrar-rota-biker.mjs --executar --criador <uid-do-admin>
 *
 * Aponta para o Firestore das credenciais. Para testar sem tocar produção:
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8181 GCLOUD_PROJECT=demo-rolemoto node scripts/cadastrar-rota-biker.mjs ...
 */
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const {firestore} = require("./lib/lib/firebase-admin");
const {FieldValue} = require("firebase-admin/firestore");

const executar = process.argv.includes("--executar");
const i = process.argv.indexOf("--criador");
const criadorId = i >= 0 ? process.argv[i + 1] : "";
if (executar && !criadorId) {
  console.error("Informe --criador <uid> (o admin dono dos cadastros).");
  process.exit(1);
}

const {monumentos} = JSON.parse(await readFile(new URL("./dados/rota-biker.json", import.meta.url), "utf8"));
const alvo = process.env.FIRESTORE_EMULATOR_HOST ?
  `emulador ${process.env.FIRESTORE_EMULATOR_HOST}` :
  `projeto ${process.env.GCLOUD_PROJECT ?? "(credenciais padrão)"}`;
console.log(`${executar ? "EXECUTANDO" : "DRY-RUN"} em ${alvo}`);

let criados = 0;
let existentes = 0;
const pulados = monumentos.filter((m) => m.status !== "ok");
for (const m of monumentos.filter((x) => x.status === "ok")) {
  const id = `rota-biker-${String(m.numero).padStart(2, "0")}`;
  const ref = firestore.collection("locais").doc(id);
  if ((await ref.get()).exists) {
    existentes += 1;
    console.log(`já existe  ${id} ${m.nome}`);
    continue;
  }
  console.log(`${executar ? "cria" : "criaria"}  ${id} #${m.numero} ${m.nome} — ${m.cidade}/${m.uf}`);
  if (!executar) continue;
  await ref.set({
    nome: `${m.nome} (Rota Biker nº ${m.numero})`,
    endereco: [m.endereco, `${m.cidade} - ${m.uf}`].filter(Boolean).join(", "),
    lat: m.lat,
    lng: m.lng,
    tipo: "local",
    categoria: "bar_moto_point",
    facilidades: [],
    aberto24h: false,
    horarios: [],
    linkMaps: `https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lng}`,
    fotoFachadaUrl: "",
    fotosUrls: [],
    fotoAtribuicao: "",
    criadorId,
    googlePlaceId: null,
    notaMedia: 0,
    totalAvaliacoes: 0,
    recomendacoesComboio: 0,
    somaNotas: 0,
    rotaBiker: true,
    rotaBikerNumero: m.numero,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  criados += 1;
}
console.log(`\n${executar ? "criados" : "a criar"}: ${executar ? criados : monumentos.length - pulados.length - existentes}, já existentes: ${existentes}`);
console.log("Fora do cadastro inicial:");
for (const m of pulados) console.log(`  #${m.numero} ${m.nome} — ${m.status}`);
process.exit(0);
