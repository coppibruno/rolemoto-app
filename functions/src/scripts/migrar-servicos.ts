/**
 * SPEC 075 SV1 — backfill de `tipo` em `locais` e em `sugestoesLocal`.
 *
 * - `categoria = oficina` vira `tipo = servico` e `categoria = oficina_mecanica`.
 * - Categoria já de serviço sem `tipo` ganha `tipo = servico`.
 * - O resto sem `tipo` ganha `tipo = local`.
 * - Documento que já tem `tipo` válido (e não é oficina antiga) fica como está.
 *
 * Idempotente: a segunda rodada não escreve nada. Ofertas, cupons, avaliações
 * e check-ins são por `localId` e não mudam. Sem --aplicar, só simula.
 *
 *   cd functions
 *   npm run migrar:servicos                 # simulação em produção
 *   npm run migrar:servicos -- --aplicar    # grava em produção
 *   npm run migrar:servicos -- --emulador   # usa FIRESTORE_EMULATOR_HOST
 */
import {FieldValue} from "firebase-admin/firestore";
import {patchMigracaoServico} from "../lib/tipo-local";

const LOTE = 400;

const emuladorLigado = (): boolean => Boolean(process.env.FIRESTORE_EMULATOR_HOST);

type Resumo = {lidos: number; servicos: number; locais: number; jaCertos: number};

const migrarColecao = async (
  colecao: string,
  campoCategoria: "categoria" | "categoriaSugerida",
  aplicar: boolean,
): Promise<Resumo> => {
  const {firestore} = await import("../lib/firebase-admin.js");
  const snap = await firestore.collection(colecao).get();
  const resumo: Resumo = {lidos: 0, servicos: 0, locais: 0, jaCertos: 0};
  let lote = firestore.batch();
  let noLote = 0;

  for (const doc of snap.docs) {
    resumo.lidos += 1;
    const data = doc.data();
    const patch = patchMigracaoServico({tipo: data.tipo, categoria: data[campoCategoria]});
    if (!patch) {
      resumo.jaCertos += 1;
      continue;
    }
    if (patch.tipo === "servico") {
      resumo.servicos += 1;
    } else {
      resumo.locais += 1;
    }
    const nome = String(data.nome ?? doc.id);
    const destino = patch.categoria ? ` (${campoCategoria} → ${patch.categoria})` : "";
    console.log(`${colecao}/${doc.id} ${nome}: tipo → ${patch.tipo}${destino}`);
    if (!aplicar) {
      continue;
    }
    lote.update(doc.ref, {
      tipo: patch.tipo,
      ...(patch.categoria ? {[campoCategoria]: patch.categoria} : {}),
      ...(colecao === "locais" ? {updatedAt: FieldValue.serverTimestamp()} : {}),
    });
    noLote += 1;
    if (noLote >= LOTE) {
      await lote.commit();
      lote = firestore.batch();
      noLote = 0;
    }
  }
  if (aplicar && noLote > 0) {
    await lote.commit();
  }
  return resumo;
};

const main = async (): Promise<void> => {
  const args = process.argv.slice(2);
  const aplicar = args.includes("--aplicar");
  const querEmulador = args.includes("--emulador");

  if (querEmulador && !emuladorLigado()) {
    console.error("--emulador pede FIRESTORE_EMULATOR_HOST (ex.: 127.0.0.1:8080).");
    process.exit(1);
  }
  if (!querEmulador && emuladorLigado()) {
    console.error(
      "FIRESTORE_EMULATOR_HOST está definido. Use --emulador para o emulador " +
      "ou feche a variável para falar com produção.",
    );
    process.exit(1);
  }

  process.env.GCLOUD_PROJECT ??= "rolemoto-bc47f";
  process.env.GOOGLE_CLOUD_PROJECT ??= "rolemoto-bc47f";

  const alvo = querEmulador ? "emulador" : "produção";
  console.log(aplicar ? `Gravando no ${alvo}.` : `Simulação no ${alvo}. Nada será gravado.`);

  const locais = await migrarColecao("locais", "categoria", aplicar);
  const sugestoes = await migrarColecao("sugestoesLocal", "categoriaSugerida", aplicar);

  const verbo = aplicar ? "gravados" : "previstos";
  console.log("---");
  for (const [nome, r] of [["locais", locais], ["sugestoesLocal", sugestoes]] as const) {
    console.log(
      `${nome}: lidos ${r.lidos}, serviços ${verbo} ${r.servicos}, ` +
      `locais ${verbo} ${r.locais}, já certos ${r.jaCertos}`,
    );
  }
  if (!aplicar && locais.servicos + locais.locais + sugestoes.servicos + sugestoes.locais > 0) {
    console.log("Para gravar: npm run migrar:servicos -- --aplicar");
  }
};

main().catch((error: unknown) => {
  const mensagem = error instanceof Error ? error.message : String(error);
  console.error(mensagem);
  process.exit(1);
});
