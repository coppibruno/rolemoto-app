import type {MedalhaPublica, MedalhaTelemetria} from "./conquista";

/** SPEC 088: pausa da gravação (ISO). */
export type PausaTelemetria = {
  inicioEm: string;
  fimEm: string;
  lat: number;
  lng: number;
};

/** SPEC 088: traçado de um segmento ativo (mesmo formato do `tracado`). */
export type TracadoSegmento = {
  tracado: string;
  velocidades: string;
};

export type PontoTelemetria = {
  lat: number;
  lng: number;
  nome: string;
  endereco: string;
};

export type RoleTelemetria = {
  id: string;
  usuarioId: string;
  titulo: string;
  velocidadeMaxKmh: number;
  velocidadeMediaKmh: number;
  distanciaKm: number;
  tempoSegundos: number;
  tempoMovimentoSegundos: number;
  iniciadoEm: string;
  encerradoEm: string;
  pontoInicio: PontoTelemetria;
  pontoFim: PontoTelemetria;
  /** Encoded polyline (precisão 5); "" em passeios antigos. Só no detalhe. */
  tracado?: string;
  /**
   * Velocidades (décimos de km/h, delta-encoded) alinhadas aos vértices do
   * `tracado`. Ausente/`""` em passeios antigos. Só no detalhe.
   */
  tracadoVelocidades?: string;
  /** Ausente em docs antigos → lido como true. */
  publica: boolean;
  /** Só no detalhe. Ausente em docs antigos → `[]`. Sem velocidade para quem não é o dono. */
  medalhas?: (MedalhaTelemetria | MedalhaPublica)[];
  /** Só no detalhe. 0..4 URLs de `telemetria/{uid}/`. Ausente → `[]`. */
  fotosUrls?: string[];
  /** SPEC 088: tempo pausado (o `tempoSegundos` é só o ativo). Ausente = 0. */
  tempoPausadoSegundos?: number;
  /** SPEC 088: pausas, ordenadas. Ausente em docs antigos. */
  pausas?: PausaTelemetria[];
  /** SPEC 088: um item por segmento ativo. Ausente = usar `tracado`. */
  tracados?: TracadoSegmento[];
  /** SPEC 072: rolê ao qual a gravação está vinculada. `null` = passeio avulso. */
  roleId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RoleTelemetriaCreate = {
  titulo: string;
  velocidadeMaxKmh: number;
  velocidadeMediaKmh: number;
  distanciaKm: number;
  tempoSegundos: number;
  tempoMovimentoSegundos: number;
  iniciadoEm: string;
  encerradoEm: string;
  pontoInicio: PontoTelemetria;
  pontoFim: PontoTelemetria;
  tracado: string;
  /** Paralelo ao `tracado`; `""` se sem caminho ou passeio antigo. */
  tracadoVelocidades: string;
  publica: boolean;
  fotosUrls: string[];
  /** SPEC 088: tempo pausado (o `tempoSegundos` é só o ativo). Ausente = 0. */
  tempoPausadoSegundos?: number;
  /** SPEC 088: pausas, ordenadas. Ausente em docs antigos. */
  pausas?: PausaTelemetria[];
  /** SPEC 088: um item por segmento ativo. Ausente = usar `tracado`. */
  tracados?: TracadoSegmento[];
};

/** `PATCH /telemetria/:id` — só o que veio no body. */
export type RoleTelemetriaPatch = {
  publica?: boolean;
  fotosUrls?: string[];
};

export type RoleTelemetriaNovo = RoleTelemetriaCreate & {
  usuarioId: string;
  /** SPEC 072: só gravado se o autor é criador ou aceito no rolê. */
  roleId?: string | null;
};

export type ItemHistoricoTelemetria = {
  id: string;
  tipo: "telemetria";
  titulo: string;
  distanciaKm: number;
  tempoSegundos: number;
  encerradoEm: string;
  publica: boolean;
  fotoUrl: string;
  pontoInicio: PontoTelemetria;
  pontoFim: PontoTelemetria;
};
