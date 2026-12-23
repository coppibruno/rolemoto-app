import type { TelemetriaGpsAdapter } from "@/lib/telemetria/telemetria-gps.adapter";
import { medir } from "@/lib/medir";
import { geocodePontosTelemetria } from "@/app/(app)/telemetria/services/geocode-telemetria.service";
import { tentarSyncResumoPendente } from "@/app/(app)/gravar-role/services/sync-resumo-pendente";

/**
 * Resultado de encerrar a gravação de um rolê: `enviado` já virou telemetria
 * (privada), `pendente` ficou no celular e sobe quando tiver internet.
 */
export type RoleGravado = {
  roleId: string;
  titulo: string;
  distanciaKm: number;
  tempoSegundos: number;
  /** O rolê acabou sem o piloto tocar em nada (líder encerrou ou o horário fechou). */
  motivo: "finalizou" | "encerrado";
} & ({ tipo: "enviado"; telemetriaId: string } | { tipo: "pendente" });

/**
 * Para a gravação nativa vinculada a `roleId`, guarda o resumo (privado) e
 * tenta enviar na hora. `null` quando não havia gravação desse rolê.
 */
export const finalizarGravacaoDoRole = async (
  adapter: TelemetriaGpsAdapter,
  roleId: string,
  motivo: RoleGravado["motivo"],
): Promise<RoleGravado | null> => {
  const sessao = await adapter.getSession();
  if (!sessao || sessao.roleId !== roleId) return null;

  const inicio = performance.now();
  const resultado = await adapter.stop();
  let dados = { ...resultado.dados, publica: false };
  try {
    const pontos = await geocodePontosTelemetria(dados.pontoInicio, dados.pontoFim);
    dados = { ...dados, ...pontos };
  } catch {
    /* segue sem endereço */
  }
  await adapter.salvarResumoPendente({ dados });
  medir("finalizar_passeio", performance.now() - inicio, "role");

  const base = {
    roleId,
    titulo: dados.titulo,
    distanciaKm: dados.distanciaKm,
    tempoSegundos: dados.tempoSegundos,
    motivo,
  };
  const envio = await tentarSyncResumoPendente();
  if (envio.tipo === "ok") {
    return { ...base, tipo: "enviado", telemetriaId: envio.criado.id };
  }
  return { ...base, tipo: "pendente" };
};
