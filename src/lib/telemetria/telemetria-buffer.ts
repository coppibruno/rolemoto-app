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

/** SPEC 088: pausa feita pela notificação (Android). */
export type EventoTelemetriaPausa = { pausadoEmMs: number };

export type PausaPendenteTelemetria = { pausa: boolean; pausadoEmMs?: number };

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
  /** SPEC 095 PF1: até 2.000 pontos por chamada. App antigo não tem. */
  listarParte: (opcoes: { parte: number }) => Promise<{ pontos: PontoGps[]; temMais: boolean }>;
  limpar: () => Promise<void>;
  statusEnergia: () => Promise<{ economiaAtiva: boolean; afetaGps: boolean }>;
  abrirAjustesEconomia: () => Promise<void>;
  encerrarNotificacao: () => Promise<void>;
  definirContextoGravacao: (contexto: ContextoGravacao) => Promise<void>;
  paradaPendente: () => Promise<ParadaPendenteTelemetria>;
  limparParadaPendente: () => Promise<void>;
  statusNotificacoes: () => Promise<{ permitidas: boolean }>;
  /** SPEC 088: para o buffer, troca a notificação e agenda o lembrete. */
  pausar: (opcoes: { emMs: number; lembreteMs: number }) => Promise<void>;
  retomar: (opcoes: { emMs: number }) => Promise<void>;
  pausaPendente: () => Promise<PausaPendenteTelemetria>;
  limparPausaPendente: () => Promise<void>;
  addListener(
    evento: "telemetriaParada",
    ouvinte: (evento: EventoTelemetriaParada) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    evento: "telemetriaPausa",
    ouvinte: (evento: EventoTelemetriaPausa) => void,
  ): Promise<PluginListenerHandle>;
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

const converter = (pontos: PontoGps[]): PontoGps[] =>
  pontos.map((ponto) => ({
    lat: Number(ponto.lat),
    lng: Number(ponto.lng),
    t: Number(ponto.t),
    speed: ponto.speed == null ? null : Number(ponto.speed),
    accuracy: ponto.accuracy == null ? null : Number(ponto.accuracy),
    provider: ponto.provider == null ? null : String(ponto.provider),
  }));

/** Partes já encerradas: não mudam mais, então cada uma atravessa a ponte uma vez só. */
let partesProntas: PontoGps[][] = [];

const listarEmPartes = async (): Promise<PontoGps[]> => {
  const prontas = partesProntas;
  for (let i = prontas.length; ; i++) {
    const { pontos, temMais } = await plugin.listarParte({ parte: i });
    // Parte encerrada nunca é vazia: se veio, a leitura falhou no celular.
    if (!Array.isArray(pontos) || (temMais && pontos.length === 0)) throw new Error("parte ilegível");
    const parte = converter(pontos);
    if (!temMais) return [...prontas.slice(0, i), parte].flat();
    // Pelo índice: duas leituras ao mesmo tempo não repetem a parte.
    prontas[i] = parte;
  }
};

export const telemetriaBuffer = {
  iniciar: (iniciadoEmMs?: number) => {
    partesProntas = [];
    return silenciar(() => plugin.iniciar({ iniciadoEmMs }));
  },
  garantir: () => silenciar(() => plugin.garantir()),
  parar: () => silenciar(() => plugin.parar()),
  limpar: () => {
    partesProntas = [];
    return silenciar(() => plugin.limpar());
  },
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
  pausar: (emMs: number, lembreteMs: number) =>
    silenciar(() => plugin.pausar({ emMs, lembreteMs })),
  retomar: (emMs: number) => silenciar(() => plugin.retomar({ emMs })),
  limparPausaPendente: () => silenciar(() => plugin.limparPausaPendente()),
  /**
   * O front é servido pelo site; o app instalado pode ser anterior à SPEC 088 e
   * não ter `pausar`/`retomar` no plugin nativo. Só quem responde a esta sonda
   * (método novo, sem efeito colateral) mostra o botão Pausar.
   */
  suportaPausa: async (): Promise<boolean> => {
    try {
      await plugin.pausaPendente();
      return true;
    } catch {
      return false;
    }
  },
  /** APK sem SPEC 088 responde sem pausa. */
  pausaPendente: async (): Promise<PausaPendenteTelemetria> => {
    try {
      const r = await plugin.pausaPendente();
      if (r?.pausa !== true) return { pausa: false };
      return { pausa: true, pausadoEmMs: Number(r.pausadoEmMs) || Date.now() };
    } catch {
      return { pausa: false };
    }
  },
  /** Pausa feita pela notificação com a tela aberta. Devolve o "remover". */
  onPausa: (ouvinte: (evento: EventoTelemetriaPausa) => void): (() => void) => {
    let handle: PluginListenerHandle | null = null;
    let removido = false;
    void plugin
      .addListener("telemetriaPausa", (evento) => {
        ouvinte({ pausadoEmMs: Number(evento?.pausadoEmMs) || Date.now() });
      })
      .then((h) => {
        if (removido) void h.remove();
        else handle = h;
      })
      .catch(() => {
        /* plugin ausente (iOS / web) */
      });
    return () => {
      removido = true;
      void handle?.remove();
    };
  },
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
      return await listarEmPartes();
    } catch {
      /* app antigo (sem partes) ou uma parte falhou: pede tudo de uma vez */
    }
    try {
      const { pontos } = await plugin.listar();
      return Array.isArray(pontos) ? converter(pontos) : [];
    } catch {
      return [];
    }
  },
};
