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

/** Província/estado fora do Brasil por onde a pessoa rodou. */
export type RegiaoExterior = {
  codigo: string;
  nome: string;
  pais: string;
  caixa: [minLng: number, minLat: number, maxLng: number, maxLat: number];
  contornos: number[][];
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
  /** Áreas fora do Brasil (ausente enquanto a API antiga responder). */
  exterior?: RegiaoExterior[];
  /** É a própria pessoa que está vendo. */
  eu?: boolean;
  /** Em quais rankings está entre os 3 primeiros. */
  destaques?: DestaqueRanking[];
};

export type DestaqueRanking = {
  tipo: TipoRankingPublico;
  posicao: number;
  medalha: "ouro" | "prata" | "bronze";
};
