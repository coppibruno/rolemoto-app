import type { SessaoTelemetriaLocal } from "@/types/role-telemetria";
import {
  TelemetriaGpsErro,
  type ResultadoStopTelemetria,
  type TelemetriaGpsAdapter,
} from "./telemetria-gps.adapter";

export const webAdapter: TelemetriaGpsAdapter = {
  isNative: () => false,
  pedirPermissoes: () =>
    new Promise<boolean>((resolve) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        resolve(false);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        () => resolve(true),
        () => resolve(false),
        { timeout: 15_000 },
      );
    }),
  getSession: async () => null,
  getResumoPendente: async () => null,
  salvarResumoPendente: async () => undefined,
  start: async (): Promise<SessaoTelemetriaLocal> => {
    throw new TelemetriaGpsErro(
      "nao_nativo",
      "Telemetria com tela desligada só no app Rolemoto (Android/iOS).",
    );
  },
  stop: async (): Promise<ResultadoStopTelemetria> => {
    throw new TelemetriaGpsErro("nao_nativo", "Sem sessão nativa.");
  },
  limparResumoPendente: async () => undefined,
  abrirAjustes: async () => undefined,
  abrirAjustesEconomia: async () => undefined,
};
