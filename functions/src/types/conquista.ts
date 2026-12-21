import type {PontoGps} from "../lib/calcular-metricas-telemetria";

/** `pino` (SPEC 056, velocidade) ou `trecho` A→B (SPEC 077, tempo). */
export type TipoConquista = "pino" | "trecho";

/** Campos que só o trecho tem. A fica em `lat`/`lng`; B em `latFim`/`lngFim`. */
export type CamposTrecho = {
  latFim?: number;
  lngFim?: number;
  duracaoMaxSegundos?: number;
};

/** Pino + círculo que carimba o perfil de quem passa gravando (SPEC 056). */
export type Conquista = CamposTrecho & {
  id: string;
  nome: string;
  tipo: TipoConquista;
  lat: number;
  lng: number;
  raioMetros: number;
  ativa: boolean;
  /** Não sai na API. */
  criadorId: string;
  createdAt: string;
  updatedAt: string;
};

/** `GET /conquistas` — cache do aparelho, só ativas. `tipo` só com `?tipos=`. */
export type ConquistaCatalogo = CamposTrecho & {
  id: string;
  nome: string;
  tipo?: TipoConquista;
  lat: number;
  lng: number;
  raioMetros: number;
};

/** `GET /conquistas/admin`, `POST` e `PATCH`. */
export type ConquistaAdmin = ConquistaCatalogo & {ativa: boolean};

export type ConquistaDados = CamposTrecho & {
  nome: string;
  tipo: TipoConquista;
  lat: number;
  lng: number;
  raioMetros: number;
};

export type ConquistaCreate = ConquistaDados & {criadorId: string};

export type ConquistaUpdate = Partial<Omit<ConquistaDados, "tipo"> & {ativa: boolean}>;

/** Doc `usersconquista/{usuarioId}_{conquistaId}`. */
export type UsuarioConquista = {
  id: string;
  usuarioId: string;
  conquistaId: string;
  /** Pino. No trecho fica 0. */
  velocidadeMaxKmh: number;
  /** Trecho: o melhor tempo, em segundos (SPEC 077). */
  tempoSegundos?: number;
  /** Trecho: média da passagem do recorde; `null` quando não deu para medir. */
  velocidadeMediaKmh?: number | null;
  /** Passeio da máxima atual. Não sai na API. */
  telemetriaId: string;
  primeiraVezEm: string;
  recordeEm: string;
  createdAt: string;
  updatedAt: string;
};

export type PassagemNova = {
  usuarioId: string;
  conquistaId: string;
  velocidadeMaxKmh: number;
  telemetriaId: string;
};

export type PassagemTempoNova = {
  usuarioId: string;
  conquistaId: string;
  tempoSegundos: number;
  velocidadeMediaKmh: number | null;
  telemetriaId: string;
};

export type NovidadeConquista = "primeira" | "recorde";

/** Item de `conquistas` na resposta 201 do `POST /telemetria`. */
export type ConquistaConcedida = {
  id: string;
  nome: string;
  /** Pino. No trecho vem 0. */
  velocidadeMaxKmh: number;
  novidade: NovidadeConquista;
  tipo?: "trecho";
  tempoSegundos?: number;
};

/** `GET /perfil` — só o próprio piloto vê a velocidade ou o tempo. */
export type ConquistaPerfil = {
  id: string;
  nome: string;
  tipo: TipoConquista;
  velocidadeMaxKmh?: number;
  tempoSegundos?: number;
};

/** `GET /usuarios/:uid` — nunca leva a velocidade nem o tempo. */
export type ConquistaPublica = {
  id: string;
  nome: string;
  tipo: TipoConquista;
};

/** `passagem` = cruzou o pino sem subir o recorde (SPEC 058). */
export type NovidadeMedalha = NovidadeConquista | "passagem";

/** Item de `rolestelemetria.medalhas`; nome e coordenada congelados no `POST`. */
export type MedalhaTelemetria = {
  conquistaId: string;
  nome: string;
  lat: number;
  lng: number;
  /** Pino: a deste passeio, uma casa. Só o dono do passeio recebe. */
  velocidadeMaxKmh?: number;
  novidade: NovidadeMedalha;
  /** Ausente = pino. */
  tipo?: "trecho";
  /** Trecho: B e raio congelados no `POST`. */
  latFim?: number;
  lngFim?: number;
  raioMetros?: number;
  /** Trecho: o tempo deste passeio. Só o dono recebe. */
  tempoSegundos?: number;
  velocidadeMediaKmh?: number | null;
};

export type MedalhaPublica = Omit<
  MedalhaTelemetria,
  "velocidadeMaxKmh" | "tempoSegundos" | "velocidadeMediaKmh"
>;

export type ResultadoConcessao = {
  /** 201 do `POST /telemetria`: só `primeira` e `recorde`. */
  conquistas: ConquistaConcedida[];
  medalhas: MedalhaTelemetria[];
};

/** Seguidos considerados no placar (mais recentes primeiro). Só quem tem carimbo custa leitura. */
export const TETO_RODA_RANKING = 1000;

/** Linha de `GET /conquistas/:id/ranking`. */
export type ItemRanking = {
  posicao: number | null;
  uid: string;
  apelido: string;
  fotoUrl: string;
  velocidadeMaxKmh: number | null;
  /** Trecho (SPEC 077). */
  tempoSegundos?: number | null;
  velocidadeMediaKmh?: number | null;
  eu: boolean;
};

/** Clube ou grupo em que o placar é calculado (Destaques). */
export type ClubeDoRanking = {
  id: string;
  slug: string;
  nome: string;
  sigla: string;
  tipo: "motoclube" | "grupo";
};

export type RankingConquista = {
  conquista: {id: string; nome: string; tipo: TipoConquista};
  teto: number;
  /** Clube do placar; `null` quando a pessoa não está em nenhum clube ou grupo. */
  clube: ClubeDoRanking | null;
  /** Clubes e grupos ativos da pessoa, para trocar o placar. */
  clubes: ClubeDoRanking[];
  itens: ItemRanking[];
};

/** Recorte do buffer GPS dentro de um círculo, enviado no `POST /telemetria`. */
export type AmostraConquista = {
  conquistaId: string;
  pontos: PontoGps[];
};

/** Bordas de A e de B de uma passagem pelo trecho (SPEC 077 §4.1). */
export type AmostraTrecho = {
  conquistaId: string;
  pontosA: PontoGps[];
  pontosB: PontoGps[];
};
