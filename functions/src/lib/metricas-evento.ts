import type {DiaContador} from "../repositories/interfaces/contador-diario.repository";

/**
 * SPEC 091 AP13 — contadores e montagem do painel do organizador.
 * Funções puras; a leitura e a escrita ficam nas rotas.
 */

export const TIPOS_METRICA_EVENTO = ["visualizacao", "link", "ingresso", "compartilhou"] as const;
export type TipoMetricaEvento = typeof TIPOS_METRICA_EVENTO[number];

/** Os contadores novos contam a partir desta data (estado honesto, Q26). */
export const METRICAS_EVENTO_DESDE_YMD = "2026-12-18";

export const ehTipoMetricaEvento = (valor: unknown): valor is TipoMetricaEvento =>
  typeof valor === "string" && (TIPOS_METRICA_EVENTO as readonly string[]).includes(valor);

/** Id do documento de controle: 1 contagem por pessoa, tipo, evento e dia. */
export const chaveControleMetrica = (
  uid: string,
  tipo: string,
  alvoId: string,
  ymd: string,
): string => `${uid}_${tipo}_${alvoId}_${ymd}`;

export type PainelEvento = {
  evento: {id: string; titulo: string; dataHoraAbertura: string};
  inscritos: {total: number; porDia: {ymd: string; total: number}[]};
  pendentes: number;
  convites: {enviados: number; aceitos: number};
  avaliacoes: {nota: number; total: number};
  albuns: number;
  visualizacoes: {total: number; desde: string};
  /** Só quando o painel completo está liberado; senão `null` e `bloqueado` lista o que falta. */
  completo: {
    porDia: {ymd: string; visualizacoes: number; inscritos: number}[];
    funil: {visualizacoes: number; inscritos: number; taxaPercentual: number | null};
    origem: {link: number; ingresso: number; compartilhou: number};
  } | null;
  bloqueado: ("grafico_funil" | "origem")[];
};

const soma = (dias: DiaContador[], tipo: TipoMetricaEvento): number =>
  dias.reduce((acc, dia) => acc + (dia.contagens[tipo] ?? 0), 0);

export const inscritosPorDia = (criadosEm: string[]): {ymd: string; total: number}[] => {
  const mapa = new Map<string, number>();
  for (const iso of criadosEm) {
    const ymd = iso.slice(0, 10);
    mapa.set(ymd, (mapa.get(ymd) ?? 0) + 1);
  }
  return [...mapa.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([ymd, total]) => ({ymd, total}));
};

export const montarPainelEvento = (entrada: {
  evento: PainelEvento["evento"];
  inscritosPorDia: {ymd: string; total: number}[];
  totalInscritos: number;
  pendentes: number;
  convites: {enviados: number; aceitos: number};
  avaliacoes: {nota: number; total: number};
  albuns: number;
  dias: DiaContador[];
  completo: boolean;
}): PainelEvento => {
  const visualizacoes = soma(entrada.dias, "visualizacao");
  const base: PainelEvento = {
    evento: entrada.evento,
    inscritos: {total: entrada.totalInscritos, porDia: entrada.inscritosPorDia},
    pendentes: entrada.pendentes,
    convites: entrada.convites,
    avaliacoes: entrada.avaliacoes,
    albuns: entrada.albuns,
    visualizacoes: {total: visualizacoes, desde: METRICAS_EVENTO_DESDE_YMD},
    completo: null,
    bloqueado: ["grafico_funil", "origem"],
  };
  if (!entrada.completo) return base;

  const inscPorDia = new Map(entrada.inscritosPorDia.map((d) => [d.ymd, d.total]));
  const ymds = new Set([...entrada.dias.map((d) => d.ymd), ...inscPorDia.keys()]);
  const porDia = [...ymds].sort().map((ymd) => ({
    ymd,
    visualizacoes: entrada.dias.find((d) => d.ymd === ymd)?.contagens.visualizacao ?? 0,
    inscritos: inscPorDia.get(ymd) ?? 0,
  }));
  return {
    ...base,
    bloqueado: [],
    completo: {
      porDia,
      funil: {
        visualizacoes,
        inscritos: entrada.totalInscritos,
        taxaPercentual: visualizacoes > 0 ?
          Math.round((entrada.totalInscritos / visualizacoes) * 1000) / 10 :
          null,
      },
      origem: {
        link: soma(entrada.dias, "link"),
        ingresso: soma(entrada.dias, "ingresso"),
        compartilhou: soma(entrada.dias, "compartilhou"),
      },
    },
  };
};

/** Convidados que depois viraram inscritos (aceite derivado, SPEC 091 AP13). */
export const convitesAceitos = (convidadoIds: string[], inscritosIds: Iterable<string>): number => {
  const inscritos = new Set(inscritosIds);
  return convidadoIds.filter((id) => inscritos.has(id)).length;
};
