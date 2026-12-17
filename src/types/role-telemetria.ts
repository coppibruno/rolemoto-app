import type { BandeiraNova } from "./bandeira";
import type {
  AmostraConquista,
  AmostraTrecho,
  ConquistaConcedida,
  MedalhaTelemetria,
} from "./conquista";

/** SPEC 088: pausa salva no rolê (ISO). */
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
  /** Encoded polyline (precisão 5); vazio em passeios antigos. Só no detalhe. */
  tracado?: string;
  /**
   * Velocidades (décimos de km/h, delta-encoded) alinhadas aos vértices do
   * `tracado`. Ausente/`""` em passeios antigos. Só no detalhe.
   */
  tracadoVelocidades?: string;
  /** Ausente em docs antigos → lido como true. */
  publica: boolean;
  /** Só no detalhe (SPEC 058). */
  medalhas?: MedalhaTelemetria[];
  /** Só no detalhe. 0..4 fotos. */
  fotosUrls?: string[];
  /** SPEC 088: tempo pausado (o `tempoSegundos` é só o ativo). Ausente = 0. */
  tempoPausadoSegundos?: number;
  /** SPEC 088: pausas da gravação, ordenadas. */
  pausas?: PausaTelemetria[];
  /** SPEC 088: um item por segmento ativo. Ausente = usar `tracado`. */
  tracados?: TracadoSegmento[];
  /** SPEC 072: rolê vinculado; `null`/ausente = passeio avulso. */
  roleId?: string | null;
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
  tracado?: string;
  /** Paralelo ao `tracado`; `""` se sem caminho. */
  tracadoVelocidades?: string;
  publica?: boolean;
  fotosUrls?: string[];
  /** Recorte dos pinos cruzados, cortado no `stop()` nativo (SPEC 056). */
  amostras?: AmostraConquista[];
  /** Trechos A→B (SPEC 077). */
  amostrasTrecho?: AmostraTrecho[];
  /** SPEC 088: tempo pausado (o `tempoSegundos` é só o ativo). Ausente = 0. */
  tempoPausadoSegundos?: number;
  /** SPEC 088: pausas da gravação, ordenadas. */
  pausas?: PausaTelemetria[];
  /** SPEC 088: um item por segmento ativo. Ausente = usar `tracado`. */
  tracados?: TracadoSegmento[];
  /** SPEC 072: grava vinculado ao rolê ao vivo. */
  roleId?: string | null;
};

/** 201 do `POST /telemetria`: o passeio e os carimbos novos ou recordes. */
export type RoleTelemetriaCriada = RoleTelemetria & {
  conquistas?: ConquistaConcedida[];
  /** SPEC 090 — estados e países que apareceram com este rolê. App antigo ignora. */
  bandeirasNovas?: BandeiraNova[];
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

/** Estado local da sessão (plugin / adapter) — não vai inteiro à API. */
export type SessaoTelemetriaLocal = {
  sessaoId: string;
  iniciadoEm: string;
  distanciaKm: number;
  velocidadeMaxKmh: number;
  somaVelocidadesKmh: number;
  quantidadeVelocidades: number;
  primeiro: {lat: number; lng: number; t: number} | null;
  ultimo: {lat: number; lng: number; t: number} | null;
  tempoMovimentoSegundos: number;
  /** SPEC 072: rolê da gravação (a sessão remota repassa os pontos ao comboio). */
  roleId?: string | null;
  /** SPEC 088: epoch ms da pausa em aberto; `null`/ausente = gravando. */
  pausadoEm?: number | null;
  /** SPEC 088: soma das pausas já encerradas (ms). */
  tempoPausadoMs?: number;
};
