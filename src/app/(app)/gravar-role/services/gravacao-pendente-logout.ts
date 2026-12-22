import { obterAdapterGps } from "@/lib/telemetria/telemetria-gps.adapter";
import { geocodePontosTelemetria } from "../../telemetria/services/geocode-telemetria.service";
import { tentarSyncResumoPendente } from "./sync-resumo-pendente";

/**
 * SPEC 091 AP1 — gravação guardada no aparelho que ainda não foi para a conta.
 * `ativa`: está gravando; `resumo`: já parou, falta salvar.
 */
export type GravacaoPendente = "ativa" | "resumo" | null;

export const verificarGravacaoPendente = async (): Promise<GravacaoPendente> => {
  try {
    const adapter = await obterAdapterGps();
    if (!adapter.isNative()) return null;
    if (await adapter.getSession()) return "ativa";
    if (await adapter.getResumoPendente()) return "resumo";
    return null;
  } catch {
    return null;
  }
};

/** Para a gravação em curso (se houver) e guarda o resumo no aparelho. */
const pararEGuardar = async (): Promise<void> => {
  const adapter = await obterAdapterGps();
  if (await adapter.getSession()) {
    const resultado = await adapter.stop();
    let dados = { ...resultado.dados, publica: false };
    try {
      dados = { ...dados, ...(await geocodePontosTelemetria(dados.pontoInicio, dados.pontoFim)) };
    } catch {
      /* segue sem endereço */
    }
    await adapter.salvarResumoPendente({ dados });
  }
};

/** Salva na conta de quem está saindo. `false` quando não deu (sem internet): não sai. */
export const salvarGravacaoNaConta = async (): Promise<boolean> => {
  try {
    await pararEGuardar();
    const envio = await tentarSyncResumoPendente();
    return envio.tipo === "ok" || envio.tipo === "vazio";
  } catch {
    return false;
  }
};

export const descartarGravacaoPendente = async (): Promise<void> => {
  const adapter = await obterAdapterGps();
  if (await adapter.getSession()) await adapter.stop();
  await adapter.limparResumoPendente();
};
