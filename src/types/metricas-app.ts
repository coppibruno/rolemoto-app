/** `GET /admin/metricas` — painel de evolução do app (admin). */
export type PeriodoMetricas = 7 | 30 | 90;

export type DiaMetricas = {
  dia: string;
  novosUsuarios: number;
  totalUsuarios: number;
  ativos: number;
  roles: number;
  gravacoes: number;
  posts: number;
  participacoes: number;
};

export type MetricasApp = {
  periodo: { dias: PeriodoMetricas; inicio: string; fim: string };
  resumo: {
    usuarios: number;
    novosNoPeriodo: number;
    ativosHoje: number;
    ativos7d: number;
    ativos30d: number;
    roles: number;
    eventos: number;
    gravacoes: number;
    posts: number;
  };
  serie: DiaMetricas[];
};
