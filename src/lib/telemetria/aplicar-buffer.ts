import type { EstadoCalculo, PontoGps } from "./calcular-metricas";
import { processarComPausas, type PausaLocal } from "./pausa";

const remotoTemDados = (remoto: EstadoCalculo): boolean =>
  remoto.distanciaKm > 0 ||
  remoto.velocidadeMaxKmh > 0 ||
  remoto.tempoMovimentoSegundos > 0 ||
  remoto.ultimo != null;

const preferirMaisDistancia = (
  local: EstadoCalculo,
  outro: EstadoCalculo,
): EstadoCalculo => {
  if (!remotoTemDados(outro)) return local;
  if (outro.distanciaKm + 0.01 < local.distanciaKm) {
    return {
      ...local,
      velocidadeMaxKmh: Math.max(
        local.velocidadeMaxKmh,
        outro.velocidadeMaxKmh,
      ),
    };
  }
  return {
    distanciaKm: outro.distanciaKm,
    velocidadeMaxKmh: Math.max(local.velocidadeMaxKmh, outro.velocidadeMaxKmh),
    velocidadeAtualKmh: outro.velocidadeAtualKmh,
    somaVelocidadesKmh: outro.somaVelocidadesKmh,
    quantidadeVelocidades: outro.quantidadeVelocidades,
    tempoMovimentoSegundos: Math.max(
      local.tempoMovimentoSegundos,
      outro.tempoMovimentoSegundos,
    ),
    primeiro: outro.primeiro ?? local.primeiro,
    ultimo: outro.ultimo ?? local.ultimo,
    paradoDesde: outro.paradoDesde,
    velocidadesRecentesKmh: outro.velocidadesRecentesKmh ?? [],
  };
};

/** SPEC 088: com `pausas`, cada segmento é processado sozinho e somado. */
export const incorporarBuffer = (
  local: EstadoCalculo,
  pontos: PontoGps[],
  pausas: PausaLocal[] = [],
): EstadoCalculo => {
  if (pontos.length === 0) return local;
  return preferirMaisDistancia(local, processarComPausas(pontos, pausas));
};

export const mesclarComRemoto = (
  local: EstadoCalculo,
  remoto: EstadoCalculo | null,
): EstadoCalculo => {
  if (!remoto) return local;
  return preferirMaisDistancia(local, remoto);
};
