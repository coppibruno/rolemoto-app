import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import type { PontoGps } from "./calcular-metricas";

/** SPEC 074: origem de uma parada feita fora da tela de gravação. */
export type OrigemParadaTelemetria = "notificacao";

export type EventoTelemetriaParada = {
  origem: OrigemParadaTelemetria;
  paradoEmMs: number;
};

export type ParadaPendenteTelemetria = {
  parada: boolean;
  paradoEmMs?: number;
  origem?: OrigemParadaTelemetria;
};

/** SPEC 072/074: vínculo da gravação com um rolê (texto da notificação). */
export type ContextoGravacao = {
  roleId?: string | null;
  compartilhando?: boolean;
};

export type TelemetriaBufferPlugin = {
  /** `iniciadoEmMs` alimenta o tempo da notificação (Android). */
  iniciar: (opcoes?: { iniciadoEmMs?: number }) => Promise<void>;
  garantir: () => Promise<void>;
  parar: () => Promise<void>;
  listar: () => Promise<{ pontos: PontoGps[] }>;
  limpar: () => Promise<void>;
  statusEnergia: () => Promise<{ economiaAtiva: boolean; afetaGps: boolean }>;
  abrirAjustesEconomia: () => Promise<void>;
  encerrarNotificacao: () => Promise<void>;
  definirContextoGravacao: (contexto: ContextoGravacao) => Promise<void>;
  paradaPendente: () => Promise<ParadaPendenteTelemetria>;
  limparParadaPendente: () => Promise<void>;
  statusNotificacoes: () => Promise<{ permitidas: boolean }>;
  addListener: (
    evento: "telemetriaParada",
    ouvinte: (evento: EventoTelemetriaParada) => void,
  ) => Promise<PluginListenerHandle>;
};

const plugin = registerPlugin<TelemetriaBufferPlugin>("TelemetriaBuffer", {
  web: () =>
    import("./telemetria-buffer.web").then((m) => new m.TelemetriaBufferWeb()),
});

const silenciar = async (acao: () => Promise<void>): Promise<void> => {
  try {
    await acao();
  } catch {
    /* plugin ausente no PWA / web */
  }
};

export const telemetriaBuffer = {
  iniciar: (iniciadoEmMs?: number) =>
    silenciar(() => plugin.iniciar({ iniciadoEmMs })),
  garantir: () => silenciar(() => plugin.garantir()),
  parar: () => silenciar(() => plugin.parar()),
  limpar: () => silenciar(() => plugin.limpar()),
  abrirAjustesEconomia: () => silenciar(() => plugin.abrirAjustesEconomia()),
  encerrarNotificacao: () => silenciar(() => plugin.encerrarNotificacao()),
  definirContextoGravacao: (contexto: ContextoGravacao) =>
    silenciar(() =>
      plugin.definirContextoGravacao({
        roleId: contexto.roleId ?? null,
        compartilhando: contexto.compartilhando === true,
      }),
    ),
  limparParadaPendente: () => silenciar(() => plugin.limparParadaPendente()),
  /** APK sem SPEC 074 responde sem parada. */
  paradaPendente: async (): Promise<ParadaPendenteTelemetria> => {
    try {
      const r = await plugin.paradaPendente();
      if (r?.parada !== true) return { parada: false };
      return {
        parada: true,
        paradoEmMs: Number(r.paradoEmMs) || Date.now(),
        origem: "notificacao",
      };
    } catch {
      return { parada: false };
    }
  },
  /** Sem o método (APK antigo / web) assume permitido para não travar o fluxo. */
  notificacoesPermitidas: async (): Promise<boolean> => {
    try {
      const { permitidas } = await plugin.statusNotificacoes();
      return permitidas !== false;
    } catch {
      return true;
    }
  },
  /** Parada feita pela notificação com a tela aberta. Devolve o "remover". */
  onParada: (ouvinte: (evento: EventoTelemetriaParada) => void): (() => void) => {
    let handle: PluginListenerHandle | null = null;
    let removido = false;
    void plugin
      .addListener("telemetriaParada", (evento) => {
        ouvinte({
          origem: "notificacao",
          paradoEmMs: Number(evento?.paradoEmMs) || Date.now(),
        });
      })
      .then((h) => {
        if (removido) void h.remove();
        else handle = h;
      })
      .catch(() => {
        /* plugin ausente no PWA / web */
      });
    return () => {
      removido = true;
      void handle?.remove();
    };
  },
  /** APK sem o método (antes do versionCode 3) não bloqueia: segue o fluxo antigo. */
  economiaAfetaGps: async (): Promise<boolean> => {
    try {
      const { afetaGps } = await plugin.statusEnergia();
      return afetaGps === true;
    } catch {
      return false;
    }
  },
  listar: async (): Promise<PontoGps[]> => {
    try {
      const { pontos } = await plugin.listar();
      if (!Array.isArray(pontos)) return [];
      return pontos.map((ponto) => ({
        lat: Number(ponto.lat),
        lng: Number(ponto.lng),
        t: Number(ponto.t),
        speed: ponto.speed == null ? null : Number(ponto.speed),
        accuracy: ponto.accuracy == null ? null : Number(ponto.accuracy),
        provider: ponto.provider == null ? null : String(ponto.provider),
      }));
    } catch {
      return [];
    }
  },
};
