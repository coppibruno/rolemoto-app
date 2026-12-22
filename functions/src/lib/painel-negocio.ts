import type {DiaContador} from "../repositories/interfaces/contador-diario.repository";
import {inicioSemanaSaoPaulo} from "./oferta-local";
import {paredeSaoPauloParaDate, somarDiasYmd, ymdSaoPaulo} from "./quando";

/**
 * SPEC 092 AM15 — painel do negócio. Funções puras: a rota carrega os dados
 * (cupons abertos, check-ins, avaliações, visitas) e este arquivo monta o que
 * cada dono vê. O que é de assinante só sai quando `completo` é verdadeiro.
 */

export const TIPO_VISITA = "visita";

/** Visitas ao detalhe contam desde já para todos os negócios (Q17). */
export const SEMANAS_HISTORICO = 12;

export type JanelaBasica = {
  cuponsAbertos: number;
  cuponsUsados: number;
  checkins: number;
  avaliacoes: number;
};

export type PainelNegocio = {
  basico: {
    hoje: JanelaBasica;
    seteDias: JanelaBasica;
    trintaDias: JanelaBasica;
    nota: number;
    totalAvaliacoes: number;
  };
  completo: boolean;
  /** Blocos travados; a API não manda os números deles. */
  bloqueado: ("visitas_favoritos" | "ofertas" | "historico" | "resumo")[];
  premium: {
    visitasPorDia: {ymd: string; visitas: number}[];
    favoritos: number;
    ofertas: {ofertaId: string; titulo: string; cuponsAbertos: number; cuponsUsados: number}[];
    historico: {inicio: string; cuponsAbertos: number; checkins: number}[];
    resumoSemanal: {cuponsAbertos: number; visitas: number; texto: string};
  } | null;
};

type Evento = {createdAt: string};

const desdeMs = (datas: Evento[], desde: number): number =>
  datas.filter((d) => Date.parse(d.createdAt) >= desde).length;

export const montarPainelNegocio = (entrada: {
  agora: Date;
  cupons: {ofertaId: string; createdAt: string}[];
  /** Usos confirmados no caixa ("Já usei"). */
  usos: {ofertaId: string; createdAt: string}[];
  checkins: string[];
  avaliacoes: {createdAt: string}[];
  nota: number;
  totalAvaliacoes: number;
  ofertas: {id: string; titulo: string}[];
  visitas: DiaContador[];
  favoritos: number;
  completo: boolean;
}): PainelNegocio => {
  const agora = entrada.agora;
  const checkins = entrada.checkins.map((createdAt) => ({createdAt}));
  const inicioHoje = paredeSaoPauloParaDate(ymdSaoPaulo(agora)).getTime();
  const janela = (desde: number): JanelaBasica => ({
    cuponsAbertos: desdeMs(entrada.cupons, desde),
    cuponsUsados: desdeMs(entrada.usos, desde),
    checkins: desdeMs(checkins, desde),
    avaliacoes: desdeMs(entrada.avaliacoes, desde),
  });
  const dia = 24 * 60 * 60 * 1000;
  const base: PainelNegocio = {
    basico: {
      hoje: janela(inicioHoje),
      seteDias: janela(agora.getTime() - 7 * dia),
      trintaDias: janela(agora.getTime() - 30 * dia),
      nota: entrada.nota,
      totalAvaliacoes: entrada.totalAvaliacoes,
    },
    completo: entrada.completo,
    bloqueado: entrada.completo ? [] : ["visitas_favoritos", "ofertas", "historico", "resumo"],
    premium: null,
  };
  if (!entrada.completo) return base;

  const visitasPorDia = entrada.visitas.map((d) => ({
    ymd: d.ymd,
    visitas: d.contagens[TIPO_VISITA] ?? 0,
  }));
  const contarPorOferta = (itens: {ofertaId: string}[]): Map<string, number> => {
    const mapa = new Map<string, number>();
    for (const {ofertaId} of itens) mapa.set(ofertaId, (mapa.get(ofertaId) ?? 0) + 1);
    return mapa;
  };
  const abertos = contarPorOferta(entrada.cupons);
  const usados = contarPorOferta(entrada.usos);
  const ofertas = entrada.ofertas
    .map((o) => ({
      ofertaId: o.id,
      titulo: o.titulo,
      cuponsAbertos: abertos.get(o.id) ?? 0,
      cuponsUsados: usados.get(o.id) ?? 0,
    }))
    .sort((a, b) => b.cuponsAbertos - a.cuponsAbertos);

  const inicioSemana = inicioSemanaSaoPaulo(agora);
  const historico: {inicio: string; cuponsAbertos: number; checkins: number}[] = [];
  for (let i = 0; i < SEMANAS_HISTORICO; i += 1) {
    const ymdInicio = somarDiasYmd(ymdSaoPaulo(inicioSemana), -7 * i);
    const ini = paredeSaoPauloParaDate(ymdInicio).getTime();
    const fim = paredeSaoPauloParaDate(somarDiasYmd(ymdInicio, 7)).getTime();
    const dentro = (d: Evento): boolean => {
      const t = Date.parse(d.createdAt);
      return t >= ini && t < fim;
    };
    historico.push({
      inicio: ymdInicio,
      cuponsAbertos: entrada.cupons.filter(dentro).length,
      checkins: checkins.filter(dentro).length,
    });
  }
  const semanaPassada = historico[1] ?? {cuponsAbertos: 0, checkins: 0, inicio: ""};
  const visitasSemana = entrada.visitas
    .filter((d) => d.ymd >= semanaPassada.inicio &&
      d.ymd < somarDiasYmd(semanaPassada.inicio || "1970-01-01", 7))
    .reduce((acc, d) => acc + (d.contagens[TIPO_VISITA] ?? 0), 0);
  const texto = semanaPassada.cuponsAbertos > 0 ?
    `${semanaPassada.cuponsAbertos} ` +
    `${semanaPassada.cuponsAbertos === 1 ? "piloto abriu" : "pilotos abriram"} ` +
    "seu cupom na semana passada" :
    "Nenhum cupom aberto na semana passada";
  return {
    ...base,
    bloqueado: [],
    premium: {
      visitasPorDia,
      favoritos: entrada.favoritos,
      ofertas,
      historico,
      resumoSemanal: {cuponsAbertos: semanaPassada.cuponsAbertos, visitas: visitasSemana, texto},
    },
  };
};
