/**
 * SPEC 080 — migra os primeiros organizadores. Dry-run por padrão; `--aplicar` grava.
 *
 *   node scripts/migrar-organizadores.mjs            # mostra o que faria
 *   node scripts/migrar-organizadores.mjs --aplicar  # grava
 *
 * 1. Lista fixa (decidida com o produto em 09/12/2026):
 *    - Nelsinho Amaral (líder do RidersBnu): deixa de ser admin; criar evento,
 *      criar serviço e rolê com localização ao vivo.
 *    - Alisson Binski (binskidetail): criar serviço.
 * 2. Todo líder de motoclube ativo que não é admin ganha `criarEvento`
 *    (a mesma regra que a API aplica quando o admin define um líder novo).
 *
 * Admin fica de fora do passo 2 (já pode tudo). Rodar de novo não duplica nada.
 * Aponta para o emulador se FIRESTORE_EMULATOR_HOST estiver setado.
 */
import {createRequire} from "node:module";

const require = createRequire(new URL("../functions/package.json", import.meta.url));
const {initializeApp, getApps} = require("firebase-admin/app");
const {getFirestore, FieldValue, Timestamp} = require("firebase-admin/firestore");
const {getAuth} = require("firebase-admin/auth");

const aplicar = process.argv.includes("--aplicar");

if (!getApps().length) {
  initializeApp({projectId: process.env.GCLOUD_PROJECT ?? process.env.FIREBASE_PROJECT ?? "rolemoto-bc47f"});
}
const db = getFirestore();
const agora = Timestamp.now();

const ORDEM = ["criarLocal", "criarServico", "criarEvento"];
const ordenar = (lista) => ORDEM.filter((p) => lista.includes(p));

/** @type {{uid: string, rotulo: string, empresa: string, instagram: string | null, permissoes: string[], aoVivo: boolean, removerAdmin: boolean}[]} */
const LISTA = [
  {
    uid: "ArA1Dqw5WQVBjQrvyIv1zgDxAWC3",
    rotulo: "Nelsinho Amaral",
    empresa: "RidersBnu",
    instagram: "ridersblumenau",
    permissoes: ["criarEvento", "criarServico"],
    aoVivo: true,
    removerAdmin: true,
  },
  {
    uid: "dHRvIVPMFoYW37sZtaPPoQljxMr1",
    rotulo: "Alisson Binski",
    empresa: "binskidetail",
    instagram: "binskidetail",
    permissoes: ["criarServico"],
    aoVivo: false,
    removerAdmin: false,
  },
];

const prefixo = aplicar ? "GRAVANDO " : "[dry-run]";
let mudancas = 0;

const organizadorDe = (atual, dados) => ({
  status: "aprovado",
  empresa: dados.empresa,
  instagram: dados.instagram,
  permissoes: dados.permissoes,
  motivo: null,
  pedidoEm: atual?.pedidoEm ?? null,
  decididoEm: agora,
  decididoPor: "script",
  origemLider: dados.origemLider,
});

const iguais = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 1. Lista fixa.
const daLista = new Set();
for (const alvo of LISTA) {
  daLista.add(alvo.uid);
  const ref = db.collection("users").doc(alvo.uid);
  const snap = await ref.get();
  if (!snap.exists) {
    console.warn(`!! ${alvo.rotulo} (${alvo.uid}) não existe — pulando`);
    continue;
  }
  const d = snap.data();
  const atual = d.organizador ?? null;
  const permissoes = ordenar([...new Set([...(atual?.status === "aprovado" ? atual.permissoes ?? [] : []), ...alvo.permissoes])]);
  const patch = {};
  const jaOk =
    atual?.status === "aprovado" &&
    iguais(atual.permissoes, permissoes) &&
    atual.empresa === alvo.empresa &&
    (atual.instagram ?? null) === alvo.instagram;
  if (!jaOk) {
    patch.organizador = organizadorDe(atual, {...alvo, permissoes, origemLider: false});
  }
  if (alvo.aoVivo && d.verificadoLocalizacaoAoVivo !== true) {
    patch.verificadoLocalizacaoAoVivo = true;
    patch.verificadoLocalizacaoAoVivoEm = FieldValue.serverTimestamp();
    patch.verificadoLocalizacaoAoVivoPor = "script";
  }
  if (alvo.removerAdmin && d.admin === true) {
    patch.admin = false;
  }

  console.log(`${prefixo} ${alvo.rotulo} (${alvo.uid})`);
  console.log(`          antes: admin=${d.admin === true} aoVivo=${d.verificadoLocalizacaoAoVivo === true} organizador=${atual ? `${atual.status} ${JSON.stringify(atual.permissoes)}` : "—"}`);
  console.log(`          depois: admin=${patch.admin ?? (d.admin === true)} aoVivo=${alvo.aoVivo || d.verificadoLocalizacaoAoVivo === true} organizador=aprovado ${JSON.stringify(permissoes)} empresa="${alvo.empresa}" @${alvo.instagram ?? "—"}`);
  if (Object.keys(patch).length === 0) {
    console.log("          (nada a mudar)");
    continue;
  }
  mudancas += 1;
  if (aplicar) {
    await ref.update(patch);
  }

  // Custom claim `admin` (usado em `isAdmin` de algumas rotas) também sai.
  if (alvo.removerAdmin) {
    try {
      const user = await getAuth().getUser(alvo.uid);
      const claims = user.customClaims ?? {};
      if (claims.admin === true) {
        console.log(`          claim admin no Auth: removendo`);
        if (aplicar) {
          const {admin: _admin, ...resto} = claims;
          await getAuth().setCustomUserClaims(alvo.uid, resto);
        }
      }
    } catch (error) {
      console.warn(`          (Auth indisponível para conferir o claim: ${error.code ?? error.message})`);
    }
  }
}

// 2. Líderes de clubes ativos.
const clubes = await db.collection("motoclubes").where("status", "==", "ativo").get();
for (const clube of clubes.docs) {
  const {liderId, nome} = clube.data();
  if (!liderId || daLista.has(liderId)) continue;
  const ref = db.collection("users").doc(liderId);
  const snap = await ref.get();
  if (!snap.exists) continue;
  const d = snap.data();
  if (d.admin === true) {
    console.log(`--        ${d.nome} lidera ${nome}, mas é admin — fica de fora`);
    continue;
  }
  const atual = d.organizador ?? null;
  if (atual?.status === "aprovado" && (atual.permissoes ?? []).includes("criarEvento")) {
    console.log(`--        ${d.nome} lidera ${nome} e já tem criarEvento`);
    continue;
  }
  const aprovado = atual?.status === "aprovado";
  const permissoes = ordenar([...(aprovado ? atual.permissoes ?? [] : []), "criarEvento"]);
  console.log(`${prefixo} líder ${d.nome} (${liderId}) de ${nome} → criarEvento`);
  mudancas += 1;
  if (aplicar) {
    await ref.update({
      organizador: organizadorDe(atual, {
        empresa: aprovado ? atual.empresa : (atual?.empresa || nome),
        instagram: aprovado ? (atual.instagram ?? null) : (atual?.instagram ?? clube.data().instagram ?? null),
        permissoes,
        origemLider: true,
      }),
    });
  }
}

console.log(`\n${mudancas} usuário(s) ${aplicar ? "atualizado(s)" : "seriam atualizados"}.`);
if (!aplicar && mudancas > 0) console.log("Rode com --aplicar para gravar.");
