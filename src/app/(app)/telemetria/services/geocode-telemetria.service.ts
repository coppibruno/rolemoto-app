import { geocodeService } from "@/lib/geocode";
import { comLimite } from "@/lib/com-limite";
import type { PontoTelemetria } from "@/types/role-telemetria";

/** SPEC 095 PF2: o endereço é enfeite do resumo; não segura o fim do passeio. */
const LIMITE_ENDERECO_MS = 5_000;

const rotular = async (ponto: PontoTelemetria): Promise<PontoTelemetria> => {
  if (ponto.nome.trim() || ponto.endereco.trim()) {
    return ponto;
  }
  try {
    const label = await comLimite(
      geocodeService.reverso(ponto.lat, ponto.lng, { estiloLabel: "curto" }),
      LIMITE_ENDERECO_MS,
    );
    if (!label || label === "Sua localização") {
      return ponto;
    }
    return { ...ponto, nome: label, endereco: label };
  } catch {
    return ponto;
  }
};

export const geocodePontosTelemetria = async (
  inicio: PontoTelemetria,
  fim: PontoTelemetria,
): Promise<{ pontoInicio: PontoTelemetria; pontoFim: PontoTelemetria }> => {
  const [pontoInicio, pontoFim] = await Promise.all([
    rotular(inicio),
    rotular(fim),
  ]);
  return { pontoInicio, pontoFim };
};
