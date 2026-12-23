/**
 * SPEC 095 PF4 — cria as versões 320 e 960 px das fotos que já existem.
 * As originais só são lidas. Pode rodar de novo: pula o que já está pronto.
 * Uso: npx tsx src/scripts/criar-versoes-fotos.ts --bucket=NOME [--aplicar] [--limite=N]
 * Sem `--aplicar` só conta o que faria.
 */
import {adminStorage} from "../lib/firebase-admin";
import {criarVersoes, type ResultadoVersoes} from "../lib/versoes-foto";
import {temVersoes} from "../lib/versoes-foto-caminhos";

const EM_PARALELO = 6;

const argumento = (nome: string): string | undefined =>
  process.argv.find((a) => a.startsWith(`--${nome}=`))?.split("=")[1];

const main = async () => {
  const aplicar = process.argv.includes("--aplicar");
  const bucket = argumento("bucket");
  if (!bucket) throw new Error("Informe --bucket=NOME");
  const limite = Number(argumento("limite") ?? Infinity);
  const [arquivos] = await adminStorage.bucket(bucket).getFiles();
  const fila = arquivos.map((a) => a.name).filter(temVersoes).slice(0, limite);
  const total = new Map<ResultadoVersoes | "erro", number>();
  const somar = (chave: ResultadoVersoes | "erro") => total.set(chave, (total.get(chave) ?? 0) + 1);
  const trabalhar = async () => {
    for (let nome = fila.shift(); nome; nome = fila.shift()) {
      try {
        somar(await criarVersoes(bucket, nome, {simular: !aplicar}));
      } catch (error) {
        somar("erro");
        console.error(nome, error instanceof Error ? error.message : error);
      }
    }
  };
  await Promise.all(Array.from({length: EM_PARALELO}, trabalhar));
  console.log(aplicar ? "Aplicado" : "Simulação (nada foi gravado)", Object.fromEntries(total));
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
