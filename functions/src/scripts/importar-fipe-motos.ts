/**
 * SPEC 084 — importa marcas e modelos de motos da FIPE (Parallelum v2) para
 * `marketplacemarcas` e `marketplacemodelos`. Idempotente (upsert por código).
 * Sem preço FIPE (Q22). Em produção roda todo mês pela rota
 * `POST /interno/marketplace/importar-fipe` (Cloud Scheduler).
 *
 *   cd functions
 *   npm run fipe:motos                                   # produção
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8181 GCLOUD_PROJECT=demo-rolemoto npm run fipe:motos
 *
 * `FIPE_TOKEN` (opcional) aumenta a cota diária da Parallelum.
 */
import {importarFipe} from "../lib/marketplace/servico";

importarFipe()
  .then((resumo) => {
    console.log("FIPE importada", resumo);
    process.exit(0);
  })
  .catch((error) => {
    console.error("Falha ao importar a FIPE", error);
    process.exit(1);
  });
