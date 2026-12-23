import { WebPlugin } from "@capacitor/core";
import type { PontoGps } from "./calcular-metricas";
import type {
  ContextoGravacao,
  ParadaPendenteTelemetria,
  PausaPendenteTelemetria,
  TelemetriaBufferPlugin,
} from "./telemetria-buffer";

export class TelemetriaBufferWeb
  extends WebPlugin
  implements TelemetriaBufferPlugin
{
  iniciar = async (): Promise<void> => undefined;
  garantir = async (): Promise<void> => undefined;
  parar = async (): Promise<void> => undefined;
  listar = async (): Promise<{ pontos: PontoGps[] }> => ({ pontos: [] });
  listarParte = async (): Promise<{ pontos: PontoGps[]; temMais: boolean }> => ({
    pontos: [],
    temMais: false,
  });
  limpar = async (): Promise<void> => undefined;
  statusEnergia = async (): Promise<{
    economiaAtiva: boolean;
    afetaGps: boolean;
  }> => ({ economiaAtiva: false, afetaGps: false });
  abrirAjustesEconomia = async (): Promise<void> => undefined;
  encerrarNotificacao = async (): Promise<void> => undefined;
  definirContextoGravacao = async (
    _contexto: ContextoGravacao,
  ): Promise<void> => undefined;
  paradaPendente = async (): Promise<ParadaPendenteTelemetria> => ({
    parada: false,
  });
  limparParadaPendente = async (): Promise<void> => undefined;
  pausar = async (): Promise<void> => undefined;
  retomar = async (): Promise<void> => undefined;
  pausaPendente = async (): Promise<PausaPendenteTelemetria> => ({ pausa: false });
  limparPausaPendente = async (): Promise<void> => undefined;
  statusNotificacoes = async (): Promise<{ permitidas: boolean }> => ({
    permitidas: true,
  });
}
