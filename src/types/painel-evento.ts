export type PainelEvento = {
  evento: { id: string; titulo: string; dataHoraAbertura: string };
  inscritos: { total: number; porDia: { ymd: string; total: number }[] };
  pendentes: number;
  convites: { enviados: number; aceitos: number };
  avaliacoes: { nota: number; total: number };
  albuns: number;
  visualizacoes: { total: number; desde: string };
  completo: {
    porDia: { ymd: string; visualizacoes: number; inscritos: number }[];
    funil: { visualizacoes: number; inscritos: number; taxaPercentual: number | null };
    origem: { link: number; ingresso: number; compartilhou: number };
  } | null;
  bloqueado: ("grafico_funil" | "origem")[];
  /** Só para admin (que vê tudo): se o dono tem o painel completo liberado. */
  visaoAdmin?: { liberado: boolean };
};

export type TipoMetricaEvento = "visualizacao" | "link" | "ingresso" | "compartilhou";
