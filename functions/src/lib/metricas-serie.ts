import {somarDiasYmd} from "./quando";

/** Painel de métricas (admin) — evolução de usuários e uso do app. */

export const PERIODOS_METRICAS = [7, 30, 90] as const;
export type PeriodoMetricas = (typeof PERIODOS_METRICAS)[number];

export const periodoMetricasDe = (valor: unknown): PeriodoMetricas => {
  const n = Number(valor);
  return (PERIODOS_METRICAS as readonly number[]).includes(n) ?
    (n as PeriodoMetricas) :
    30;
};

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
  periodo: {dias: PeriodoMetricas; inicio: string; fim: string};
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

type Contagem = Exclude<keyof DiaMetricas, "dia" | "totalUsuarios">;

/** Dias `YYYY-MM-DD` de `inicio` até `fim`, inclusive. */
export const diasEntre = (inicio: string, fim: string): string[] => {
  const dias: string[] = [];
  for (let d = inicio; d <= fim; d = somarDiasYmd(d, 1)) dias.push(d);
  return dias;
};

/** Monta a série diária a partir dos dias de cada evento. */
export const montarSerie = (
  dias: string[],
  eventos: Record<Contagem, string[]>,
  usuariosAntes: number,
): DiaMetricas[] => {
  const porDia = new Map<string, DiaMetricas>(
    dias.map((dia) => [
      dia,
      {
        dia,
        novosUsuarios: 0,
        totalUsuarios: 0,
        ativos: 0,
        roles: 0,
        gravacoes: 0,
        posts: 0,
        participacoes: 0,
      },
    ]),
  );
  for (const campo of Object.keys(eventos) as Contagem[]) {
    for (const dia of eventos[campo]) {
      const linha = porDia.get(dia);
      if (linha) linha[campo] += 1;
    }
  }
  let acumulado = usuariosAntes;
  return dias.map((dia) => {
    const linha = porDia.get(dia) as DiaMetricas;
    acumulado += linha.novosUsuarios;
    linha.totalUsuarios = acumulado;
    return linha;
  });
};
