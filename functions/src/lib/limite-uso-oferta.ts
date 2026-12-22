import type {LimiteUsoOferta, PeriodoLimiteUso, SituacaoUsoCupom} from "../types/oferta-local";
import {paredeSaoPauloParaDate, somarDiasYmd, weekdaySaoPaulo, ymdSaoPaulo} from "./quando";

/**
 * Limite de uso do cupom por piloto, escolhido pelo dono na oferta. Funções puras.
 * A janela é a do calendário de Brasília: a semana zera na segunda, o mês no dia 1º,
 * o ano em 1º de janeiro. `total` nunca zera.
 */
const PERIODOS: PeriodoLimiteUso[] = ["dia", "semana", "mes", "ano", "total"];
export const MAX_VEZES_LIMITE = 99;
export const ERRO_LIMITE_USO = "O limite por piloto é de 1 a 99 vezes";

/** `undefined` = campo não veio (app antigo): quem grava mantém o que já existe. */
export const lerLimiteUso = (
  valor: unknown,
): {ok: true; limite: LimiteUsoOferta | null | undefined} | {ok: false} => {
  if (valor === undefined) return {ok: true, limite: undefined};
  if (valor === null) return {ok: true, limite: null};
  if (typeof valor !== "object") return {ok: false};
  const {vezes, periodo} = valor as {vezes?: unknown; periodo?: unknown};
  if (
    typeof vezes !== "number" || !Number.isInteger(vezes) ||
    vezes < 1 || vezes > MAX_VEZES_LIMITE
  ) {
    return {ok: false};
  }
  if (typeof periodo !== "string" || !PERIODOS.includes(periodo as PeriodoLimiteUso)) {
    return {ok: false};
  }
  return {ok: true, limite: {vezes, periodo: periodo as PeriodoLimiteUso}};
};

/** Dias (YYYY-MM-DD) em que a janela atual começa e em que a próxima começa. */
const janelaYmd = (
  periodo: PeriodoLimiteUso,
  agora: Date,
): {inicio: string; proxima: string} | null => {
  const hoje = ymdSaoPaulo(agora);
  const [ano, mes] = hoje.split("-").map(Number);
  if (periodo === "dia") return {inicio: hoje, proxima: somarDiasYmd(hoje, 1)};
  if (periodo === "semana") {
    const inicio = somarDiasYmd(hoje, -((weekdaySaoPaulo(agora) + 6) % 7));
    return {inicio, proxima: somarDiasYmd(inicio, 7)};
  }
  if (periodo === "mes") {
    const proxima = mes === 12 ?
      `${ano + 1}-01-01` :
      `${ano}-${String(mes + 1).padStart(2, "0")}-01`;
    return {inicio: `${hoje.slice(0, 7)}-01`, proxima};
  }
  if (periodo === "ano") return {inicio: `${ano}-01-01`, proxima: `${ano + 1}-01-01`};
  return null;
};

/** `usos`: datas ISO em que este piloto usou esta oferta. */
export const situacaoUso = (
  limite: LimiteUsoOferta | null | undefined,
  usos: string[],
  agora: Date,
): SituacaoUsoCupom => {
  if (!limite) return {restantes: null, esgotado: false, liberaEm: null};
  const janela = janelaYmd(limite.periodo, agora);
  const desde = janela ? paredeSaoPauloParaDate(janela.inicio).getTime() : -Infinity;
  const usados = usos.filter((iso) => Date.parse(iso) >= desde).length;
  const restantes = Math.max(0, limite.vezes - usados);
  return {
    restantes,
    esgotado: restantes === 0,
    liberaEm: janela ? paredeSaoPauloParaDate(janela.proxima).toISOString() : null,
  };
};
