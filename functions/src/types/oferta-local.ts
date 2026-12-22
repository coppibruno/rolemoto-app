import type {PainelNegocio} from "../lib/painel-negocio";
export type TipoOfertaLocal = "preco" | "percentual" | "brinde";

/** Janela do calendário em que o limite por piloto conta. `total` nunca zera. */
export type PeriodoLimiteUso = "dia" | "semana" | "mes" | "ano" | "total";
export type LimiteUsoOferta = {vezes: number; periodo: PeriodoLimiteUso};

/** Quanto o piloto ainda pode usar. `restantes: null` = sem limite. */
export type SituacaoUsoCupom = {
  restantes: number | null;
  esgotado: boolean;
  /** ISO em que a contagem zera; `null` sem limite ou em uso único. */
  liberaEm: string | null;
};

/** Campos que o dono escreve (POST e PUT). */
export type OfertaLocalDados = {
  titulo: string;
  tipo: TipoOfertaLocal;
  valor: number | null;
  codigo: string;
  regra: string;
  tetoDia: number | null;
  /** 0 = domingo … 6 = sábado. `[]` vale todos os dias. */
  dias: number[];
  horaInicio: string | null;
  horaFim: string | null;
  /** Vezes que cada piloto pode usar; ausente ou `null` = sem limite. */
  limiteUso?: LimiteUsoOferta | null;
};

export type OfertaLocal = OfertaLocalDados & {
  id: string;
  localId: string;
  ativa: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Shape da API. `codigo` é `null` para o piloto quando a oferta não está no ar. */
export type OfertaLocalCliente = {
  id: string;
  titulo: string;
  tipo: TipoOfertaLocal;
  valor: number | null;
  rotulo: string;
  codigo: string | null;
  regra: string;
  tetoDia: number | null;
  dias: number[];
  horaInicio: string | null;
  horaFim: string | null;
  limiteUso: LimiteUsoOferta | null;
  ativa: boolean;
  vigente: boolean;
};

/** Faixa do card no feed e no catálogo. Sem código. */
export type OfertaVigenteResumo = {
  id: string;
  titulo: string;
  rotulo: string;
  tetoDia: number | null;
  dias: number[];
  horaInicio: string | null;
  horaFim: string | null;
};

export type ResultadoCriarOferta =
  | {tipo: "criada"; oferta: OfertaLocal}
  | {tipo: "teto"}
  | {tipo: "codigo"};

export type ResultadoAtualizarOferta =
  | {tipo: "atualizada"; oferta: OfertaLocal}
  | {tipo: "ausente"}
  | {tipo: "codigo"};

export type UsuarioOfertaCupomCreate = {
  usuarioId: string;
  ofertaId: string;
  localId: string;
  /** `YYYY-MM-DD` em America/Sao_Paulo. */
  ymd: string;
  /** Cópia de quando abriu, para o histórico (SPEC 091 AP15) não quebrar se a oferta mudar. */
  titulo?: string;
  rotulo?: string;
  localNome?: string;
  localTipo?: "local" | "servico";
};

/** Um cupom aberto, como o piloto o vê em "Meus cupons › Já abri". */
export type CupomAbertoItem = {
  id: string;
  ofertaId: string;
  localId: string;
  localNome: string;
  localTipo: "local" | "servico";
  titulo: string;
  rotulo: string;
  abertoEm: string;
  /** A oferta sumiu ou foi pausada: sem reabrir o código. */
  encerrada: boolean;
  /** Continua valendo, mas não neste dia ou horário. */
  foraDoHorario: Pick<OfertaLocalDados, "dias" | "horaInicio" | "horaFim"> | null;
  /** Uso confirmado no caixa no dia em que abriu. */
  usado: boolean;
};

/** Uso confirmado no caixa, para "Meus cupons › Usados". */
export type CupomUsadoItem = Pick<
  CupomAbertoItem,
  "id" | "ofertaId" | "localId" | "localNome" | "localTipo" | "titulo" | "rotulo"
> & {usadoEm: string};

/** Oferta no ar agora, para "Meus cupons › Disponíveis". */
export type CupomDisponivelItem = {
  ofertaId: string;
  localId: string;
  localNome: string;
  localTipo: "local" | "servico";
  titulo: string;
  rotulo: string;
  distanciaKm: number | null;
  /** Já usou tudo o que podia; volta nesta data ISO. */
  liberaEm: string | null;
};

export type CupomOferta = {
  ofertaId: string;
  titulo: string;
  rotulo: string;
  regra: string;
  tetoDia: number | null;
  dias: number[];
  horaInicio: string | null;
  horaFim: string | null;
  /** `null` quando o piloto já usou tudo o que podia. */
  codigo: string | null;
  limiteUso: LimiteUsoOferta | null;
  uso: SituacaoUsoCupom;
  piloto: {nome: string; moto: string};
  novo: boolean;
};

export type BalcaoLocal = {
  local: {id: string; nome: string};
  semana: {cuponsAbertos: number; cuponsUsados: number; checkins: number};
  ofertas: OfertaLocalCliente[];
  /** SPEC 092 AM15: básico livre; o resto só com painel completo liberado. */
  painel: PainelNegocio;
  /** Só para admin (que vê tudo): se o dono tem o painel completo liberado. */
  visaoAdmin?: {liberado: boolean};
};
