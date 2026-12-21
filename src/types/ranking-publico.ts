/** Rankings públicos sem velocidade: km rodados, países e cidades (`GET /ranking-publico`). */
export type TipoRankingPublico = "km" | "paises" | "cidades";

export type ItemRankingPublico = {
  posicao: number;
  uid: string;
  apelido: string;
  fotoUrl: string;
  valor: number;
  eu: boolean;
  /** Países (aba países) ou estados (aba cidades); vazio na aba km. */
  bandeiras: BandeiraRanking[];
};

export type BandeiraRanking = { codigo: string; nome: string; primeiraVezEm?: string };

export type RankingPublico = {
  tipo: TipoRankingPublico;
  itens: ItemRankingPublico[];
  /** Sua posição quando fora do topo; `null` sem valor ou com o ranking desligado. */
  eu: { posicao: number; valor: number } | null;
};

/** `GET /ranking-publico/pessoa/:uid` — só áreas, nunca o traçado. */
export type PessoaDesbravada = {
  pessoa: { uid: string; apelido: string; fotoUrl: string };
  kmTotal: number;
  municipios: string[];
  porEstado: Record<string, number>;
  totaisEstado: Record<string, number>;
  estados: string[];
  paises: Array<{ codigo: string; nome: string }>;
  /** Bandeiras com a data da primeira vez. */
  bandeiras?: {
    estados: Array<{ codigo: string; nome: string; primeiraVezEm: string }>;
    paises: Array<{ codigo: string; nome: string; primeiraVezEm: string }>;
  };
  /** É a própria pessoa que está vendo. */
  eu?: boolean;
  /** Em quais rankings está entre os 3 primeiros. */
  destaques?: DestaqueRanking[];
};

export type DestaqueRanking = {
  tipo: TipoRankingPublico;
  posicao: number;
  medalha: "diamante" | "ouro" | "bronze";
};
