/**
 * Move um serviço de `locais` para a categoria `estetica` (id fixo abaixo).
 * Sem --aplicar, só simula.
 *
 *   cd functions
 *   npm run mover:estetica                 # simulação em produção
 *   npm run mover:estetica -- --aplicar    # grava em produção
 *   npm run mover:estetica -- --emulador   # usa FIRESTORE_EMULATOR_HOST
 */
import {FieldValue} from "firebase-admin/firestore";

const SERVICO_ID = "8XrAsVoDHVC2XJLUxpra";
const CATEGORIA = "estetica";

const main = async (): Promise<void> => {
  const args = process.argv.slice(2);
  const aplicar = args.includes("--aplicar");
  const querEmulador = args.includes("--emulador");
  const emuladorLigado = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

  if (querEmulador !== emuladorLigado) {
    console.error(
      querEmulador ?
        "--emulador pede FIRESTORE_EMULATOR_HOST." :
        "FIRESTORE_EMULATOR_HOST está definido. Use --emulador ou feche a variável.",
    );
    process.exit(1);
  }
  process.env.GCLOUD_PROJECT ??= "rolemoto-bc47f";
  process.env.GOOGLE_CLOUD_PROJECT ??= "rolemoto-bc47f";

  const {firestore} = await import("../lib/firebase-admin.js");
  const ref = firestore.collection("locais").doc(SERVICO_ID);
  const doc = await ref.get();
  if (!doc.exists) {
    console.error(`locais/${SERVICO_ID} não existe.`);
    process.exit(1);
  }
  const data = doc.data() ?? {};
  if (data.tipo !== "servico") {
    console.error(`locais/${SERVICO_ID} não é um serviço (tipo=${String(data.tipo)}).`);
    process.exit(1);
  }
  console.log(`${String(data.nome ?? SERVICO_ID)}: ${String(data.categoria)} → ${CATEGORIA}`);
  if (!aplicar) {
    console.log("Simulação. Para gravar: npm run mover:estetica -- --aplicar");
    return;
  }
  await ref.update({categoria: CATEGORIA, updatedAt: FieldValue.serverTimestamp()});
  console.log("Gravado.");
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
