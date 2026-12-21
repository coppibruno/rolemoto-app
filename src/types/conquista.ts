import type { PontoGps } from "@/lib/telemetria/calcular-metricas";

/** `pino` (velocidade, SPEC 056) ou `trecho` A→B (tempo, SPEC 077). */
export type TipoConquista = "pino" | "trecho";

/** Item de `GET /conquistas?tipos=pino,trecho` — o que o aparelho guarda no cache. */
export type ConquistaCatalogo = {
  id: string;
  nome: string;
  /** Ausente = pino. */
  tipo?: TipoConquista;
  /** A no trecho. */
  lat: number;
  lng: number;
  raioMetros: number;
  /** Só trecho: B e a duração máxima. */
  latFim?: number;
  lngFim?: number;
  duracaoMaxSegundos?: number;
};

/** Item de `GET /conquistas/minhas`: pino ou trecho em que o piloto tem carimbo. */
export type ConquistaMinha = Pick<ConquistaCatalogo, "id" | "nome" | "tipo">;

/** Item de `GET /conquistas/admin`, `POST` e `PATCH`. */
export type ConquistaAdmin = ConquistaCatalogo & { ativa: boolean };

export type ConquistaDados = {
  nome: string;
  tipo: TipoConquista;
  lat: number;
  lng: number;
  raioMetros: number;
  latFim?: number;
  lngFim?: number;
  duracaoMaxSegundos?: number;
};

/** Chip do perfil. Velocidade ou tempo só vêm no `GET /perfil` (o próprio piloto). */
export type ConquistaPerfil = {
  id: string;
  nome: string;
  tipo?: TipoConquista;
  velocidadeMaxKmh?: number;
  tempoSegundos?: number;
};

/** Item de `conquistas` no 201 do `POST /telemetria`. */
export type ConquistaConcedida = {
  id: string;
  nome: string;
  velocidadeMaxKmh: number;
  novidade: "primeira" | "recorde";
  tipo?: "trecho";
  tempoSegundos?: number;
};

export type NovidadeMedalha = "primeira" | "recorde" | "passagem";

/** Item de `medalhas` no `GET /telemetria/:id`. A velocidade só vem para o dono. */
export type MedalhaTelemetria = {
  conquistaId: string;
  nome: string;
  lat: number;
  lng: number;
  velocidadeMaxKmh?: number;
  novidade: NovidadeMedalha;
  /** Ausente = pino. */
  tipo?: "trecho";
  latFim?: number;
  lngFim?: number;
  raioMetros?: number;
  /** Trecho: só o dono recebe. */
  tempoSegundos?: number;
  velocidadeMediaKmh?: number | null;
};

/** Linha de `GET /conquistas/:id/ranking`. */
export type ItemRanking = {
  posicao: number | null;
  uid: string;
  apelido: string;
  fotoUrl: string;
  velocidadeMaxKmh: number | null;
  tempoSegundos?: number | null;
  velocidadeMediaKmh?: number | null;
  eu: boolean;
};

export type ClubeDoRanking = {
  id: string;
  slug: string;
  nome: string;
  sigla: string;
  tipo: "motoclube" | "grupo";
};

export type RankingConquista = {
  conquista: { id: string; nome: string; tipo?: TipoConquista };
  teto: number;
  clube: ClubeDoRanking | null;
  clubes: ClubeDoRanking[];
  itens: ItemRanking[];
};

/** Recorte do buffer dentro de um círculo, enviado no `POST /telemetria`. */
export type AmostraConquista = {
  conquistaId: string;
  pontos: PontoGps[];
};

/** Bordas de A e de B da melhor passagem por um trecho (SPEC 077 §4.1). */
export type AmostraTrecho = {
  conquistaId: string;
  pontosA: PontoGps[];
  pontosB: PontoGps[];
};
