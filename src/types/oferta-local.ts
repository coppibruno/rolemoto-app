/** Janela do calendário em que o limite por piloto conta. `total` nunca zera. */
export type PeriodoLimiteUso = "dia" | "semana" | "mes" | "ano" | "total";
export type LimiteUsoOferta = { vezes: number; periodo: PeriodoLimiteUso };

/** Quanto o piloto ainda pode usar. `restantes: null` = sem limite. */
export type SituacaoUsoCupom = { restantes: number | null; esgotado: boolean; liberaEm: string | null };

export type JanelaPainelNegocio = { cuponsAbertos: number; cuponsUsados: number; checkins: number; avaliacoes: number };

export type PainelNegocio = {
  basico: {
    hoje: JanelaPainelNegocio;
    seteDias: JanelaPainelNegocio;
    trintaDias: JanelaPainelNegocio;
    nota: number;
    totalAvaliacoes: number;
  };
  completo: boolean;
  bloqueado: ("visitas_favoritos" | "ofertas" | "historico" | "resumo")[];
  premium: {
    visitasPorDia: { ymd: string; visitas: number }[];
    favoritos: number;
    ofertas: { ofertaId: string; titulo: string; cuponsAbertos: number; cuponsUsados: number }[];
    historico: { inicio: string; cuponsAbertos: number; checkins: number }[];
    resumoSemanal: { cuponsAbertos: number; visitas: number; texto: string };
  } | null;
};

export type TipoOfertaLocal = "preco" | "percentual" | "brinde";

/** Faixa do card no feed e no catálogo. Sem código. */
export type OfertaVigenteResumo = {
  id: string;
  titulo: string;
  rotulo: string;
  tetoDia: number | null;
  /** 0 = domingo … 6 = sábado. `[]` vale todos os dias. */
  dias: number[];
  horaInicio: string | null;
  horaFim: string | null;
};

/** `codigo` é `null` para o piloto quando a oferta não está no ar. */
export type OfertaLocal = OfertaVigenteResumo & {
  tipo: TipoOfertaLocal;
  valor: number | null;
  codigo: string | null;
  regra: string;
  limiteUso: LimiteUsoOferta | null;
  ativa: boolean;
  vigente: boolean;
};

export type OfertaLocalDados = {
  titulo: string;
  tipo: TipoOfertaLocal;
  valor: number | null;
  codigo: string;
  regra: string;
  tetoDia: number | null;
  dias: number[];
  horaInicio: string | null;
  horaFim: string | null;
  limiteUso: LimiteUsoOferta | null;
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
  piloto: { nome: string; moto: string };
  novo: boolean;
};

export type BalcaoLocal = {
  local: { id: string; nome: string };
  semana: { cuponsAbertos: number; cuponsUsados: number; checkins: number };
  ofertas: OfertaLocal[];
  /** SPEC 092 AM15: básico livre; o resto só com painel completo liberado. */
  painel: PainelNegocio;
  /** Só para admin (que vê tudo): se o dono tem o painel completo liberado. */
  visaoAdmin?: { liberado: boolean };
};

export type DonoLocal = { uid: string; nome: string };

/** SPEC 091 AP15 — "Meus cupons › Já abri". */
export type CupomAbertoItem = {
  id: string;
  ofertaId: string;
  localId: string;
  localNome: string;
  localTipo: "local" | "servico";
  titulo: string;
  rotulo: string;
  abertoEm: string;
  /** A oferta sumiu ou foi pausada: o histórico fica, o código não reabre. */
  encerrada: boolean;
  /** Continua valendo, mas não neste dia ou horário. */
  foraDoHorario: { dias: number[]; horaInicio: string | null; horaFim: string | null } | null;
  usado: boolean;
};

/** "Meus cupons › Usados": confirmado no caixa. */
export type CupomUsadoItem = {
  id: string;
  ofertaId: string;
  localId: string;
  localNome: string;
  localTipo: "local" | "servico";
  titulo: string;
  rotulo: string;
  usadoEm: string;
};

/** SPEC 091 AP15 — "Meus cupons › Disponíveis". */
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

export type PeriodoCupons = "tudo" | "30d" | "6m";
