import type {
  RoleTelemetriaCreate,
  SessaoTelemetriaLocal,
} from "@/types/role-telemetria";

export type ResumoTelemetriaPendente = {
  dados: RoleTelemetriaCreate;
  /** SPEC 074: encerrada pelo "Sim, parar" da notificação (só diagnóstico/aviso). */
  paradoPelaNotificacao?: boolean;
  /** SPEC 088 Q5: encerrada sozinha ao chegar nos 7 dias. */
  encerradoPorLimite?: boolean;
};

/** SPEC 074: mensagem quando a gravação foi parada pela notificação. */
export const MENSAGEM_PARADO_PELA_NOTIFICACAO =
  "Gravação encerrada pela notificação";

/** SPEC 088 Q5: mensagem quando a gravação bateu os 7 dias. */
export const MENSAGEM_ENCERRADO_POR_LIMITE = "Gravação encerrada após 7 dias";

export type ResultadoStopTelemetria = {
  sessao: SessaoTelemetriaLocal;
  encerradoEm: string;
  dados: RoleTelemetriaCreate;
};

export class TelemetriaGpsErro extends Error {
  constructor(
    public codigo:
      | "nao_nativo"
      | "permissao_background"
      | "economia_bateria"
      | "sessao_ativa"
      | "sem_sessao"
      | "sessao_remota",
    message: string,
  ) {
    super(message);
    this.name = "TelemetriaGpsErro";
  }
}

export type TelemetriaGpsAdapter = {
  isNative: () => boolean;
  getSession: () => Promise<SessaoTelemetriaLocal | null>;
  getResumoPendente: () => Promise<ResumoTelemetriaPendente | null>;
  salvarResumoPendente: (resumo: ResumoTelemetriaPendente) => Promise<void>;
  /** SPEC 072: `roleId` vincula a gravação (e o envio nativo ao comboio) ao rolê. */
  start: (opcoes?: { roleId?: string | null }) => Promise<SessaoTelemetriaLocal>;
  stop: () => Promise<ResultadoStopTelemetria>;
  limparResumoPendente: () => Promise<void>;
  abrirAjustes: () => Promise<void>;
  /** SPEC 076: pede a permissão de localização (inclui "sempre" no nativo). */
  pedirPermissoes?: () => Promise<boolean>;
  /** Como `pedirPermissoes`, mas lança `TelemetriaGpsErro` dizendo qual falta. */
  exigirPermissoes?: () => Promise<void>;
  /** SPEC 091 AP1: a localização "o tempo todo" (tela apagada) já está liberada? */
  segundoPlanoLiberado?: () => Promise<boolean>;
  /** SPEC 091 AP1: pede o "o tempo todo" (abre os ajustes do Android). */
  pedirSegundoPlano?: () => Promise<boolean>;
  abrirAjustesEconomia: () => Promise<void>;
  /** Android: a economia de bateria está ligada e corta o GPS com a tela apagada. */
  economiaAfetaGps?: () => Promise<boolean>;
  /** SPEC 074 (Android): parada feita pela notificação com a tela aberta. */
  onParadaExterna?: (ouvinte: () => void) => () => void;
  /** SPEC 088: o build nativo instalado tem pausar/retomar? (app antigo não tem) */
  suportaPausa?: () => Promise<boolean>;
  /** SPEC 088: desliga o GPS; o rolê segue o mesmo. */
  pausar?: () => Promise<SessaoTelemetriaLocal>;
  /**
   * SPEC 088: religa o GPS num segmento novo. `null` quando a gravação já
   * passou dos 7 dias e virou resumo pendente.
   */
  retomar?: () => Promise<SessaoTelemetriaLocal | null>;
  /** SPEC 088 (Android): pausa feita pela notificação com a tela aberta. */
  onPausaExterna?: (ouvinte: (pausado: boolean) => void) => () => void;
  /** SPEC 072/074: vínculo com rolê / comboio (texto da notificação). */
  definirContextoGravacao?: (contexto: {
    roleId?: string | null;
    compartilhando?: boolean;
  }) => Promise<void>;
};

export const obterAdapterGps = async (): Promise<TelemetriaGpsAdapter> => {
  try {
    const { podeGravarTelemetriaNativa } = await import("./plataforma");
    if (!podeGravarTelemetriaNativa()) {
      const { webAdapter } = await import("./telemetria-gps.web");
      return webAdapter;
    }
    const { nativeAdapter } = await import("./telemetria-gps.native");
    return nativeAdapter;
  } catch {
    const { webAdapter } = await import("./telemetria-gps.web");
    return webAdapter;
  }
};
