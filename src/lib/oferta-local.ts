import type { LimiteUsoOferta, OfertaVigenteResumo, PeriodoLimiteUso, TipoOfertaLocal } from "@/types/oferta-local";
import { DIAS_CURTOS } from "./rotulo-dia-semana";

const DIAS_LONGOS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

type Janela = Pick<OfertaVigenteResumo, "dias" | "horaInicio" | "horaFim" | "tetoDia">;

const POR_PERIODO: Record<PeriodoLimiteUso, string> = {
  dia: "por dia",
  semana: "por semana",
  mes: "por mês",
  ano: "por ano",
  total: "no total",
};

export const ZERA_EM: Record<PeriodoLimiteUso, string> = {
  dia: "Volta a valer no dia seguinte.",
  semana: "Volta a valer toda segunda-feira.",
  mes: "Volta a valer no dia 1º de cada mês.",
  ano: "Volta a valer em 1º de janeiro.",
  total: "Depois disso, não volta a valer.",
};

/** "1 vez por semana por piloto"; sem limite → `null`. */
export const textoLimiteUso = (limite: LimiteUsoOferta | null | undefined): string | null =>
  limite ? `${limite.vezes} ${limite.vezes === 1 ? "vez" : "vezes"} ${POR_PERIODO[limite.periodo]} por piloto` : null;

/** Dia em que o cupom volta: "29/12"; em outro ano, "01/01/2027". */
export const diaQueLibera = (iso: string, agora = new Date()): string => {
  const ymd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const [ano, mes, dia] = ymd(new Date(iso)).split("-");
  return ano === ymd(agora).slice(0, 4) ? `${dia}/${mes}` : `${dia}/${mes}/${ano}`;
};

/** "17:00" → "17h"; "17:30" → "17h30". */
const horaCurta = (hora: string): string => {
  const [h, m] = hora.split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
};

/** Card: "até 17h", "até 20 por dia", os dois juntos, ou "hoje". */
export const janelaCurtaOferta = (oferta: Janela): string => {
  const partes: string[] = [];
  if (oferta.horaFim) partes.push(`até ${horaCurta(oferta.horaFim)}`);
  if (oferta.tetoDia) partes.push(`até ${oferta.tetoDia} por dia`);
  return partes.length > 0 ? partes.join(" · ") : "hoje";
};

const consecutivos = (dias: number[]): boolean =>
  dias.every((dia, i) => i === 0 || dia === dias[i - 1] + 1);

const textoDias = (dias: number[]): string | null => {
  if (dias.length === 0 || dias.length === 7) return null;
  const ordenados = [...dias].sort((a, b) => a - b);
  if (ordenados.length === 1) return DIAS_LONGOS[ordenados[0]];
  if (ordenados.length >= 3 && consecutivos(ordenados)) {
    const inicio = DIAS_CURTOS[ordenados[0]];
    const fim = DIAS_CURTOS[ordenados[ordenados.length - 1]].toLowerCase();
    return `${inicio}–${fim}`;
  }
  return ordenados.map((dia) => DIAS_CURTOS[dia]).join(", ");
};

/** Detalhe: "Quarta · 14:00–17:00", "Todo dia", "Seg–sex · o dia todo". */
export const janelaLongaOferta = (oferta: Omit<Janela, "tetoDia">): string => {
  const dias = textoDias(oferta.dias);
  const faixa =
    oferta.horaInicio && oferta.horaFim ? `${oferta.horaInicio}–${oferta.horaFim}` : null;
  if (!dias) return faixa ? `Todo dia · ${faixa}` : "Todo dia";
  return `${dias} · ${faixa ?? "o dia todo"}`;
};

export const LABELS_TIPO_OFERTA: Record<TipoOfertaLocal, string> = {
  preco: "Preço",
  percentual: "Percentual",
  brinde: "Brinde",
};

/** "32,50" ou "32.5" → 32.5; vazio ou inválido → null. */
export const lerValorOferta = (texto: string): number | null => {
  const limpo = texto.trim().replace(/\s/g, "").replace(/^R\$/i, "").replace(",", ".");
  if (!limpo) return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
};

/** 32.5 → "32,50"; 32 → "32". */
export const escreverValorOferta = (tipo: TipoOfertaLocal, valor: number | null): string => {
  if (valor === null || tipo === "brinde") return "";
  if (tipo === "percentual" || Number.isInteger(valor)) return String(valor);
  return valor.toFixed(2).replace(".", ",");
};

export type CampoOferta =
  | "titulo"
  | "valor"
  | "codigo"
  | "regra"
  | "tetoDia"
  | "limiteUso"
  | "dias"
  | "faixa"
  | "geral";

/** Liga a mensagem da API ao campo do formulário. */
export const campoDoErroOferta = (mensagem: string): CampoOferta => {
  const texto = mensagem.toLowerCase();
  if (texto.includes("nome de até")) return "titulo";
  if (texto.includes("preço") || texto.includes("percentual") || texto.includes("brinde")) {
    return "valor";
  }
  if (texto.includes("código")) return "codigo";
  if (texto.includes("regra")) return "regra";
  if (texto.includes("limite por piloto")) return "limiteUso";
  if (texto.includes("teto")) return "tetoDia";
  if (texto.includes("dia inválido")) return "dias";
  if (texto.includes("horário") || texto.includes("início") || texto.includes("fim")) {
    return "faixa";
  }
  return "geral";
};

/** SPEC 093 AB2/AB6 — erro junto ao campo, antes de ir para a API. */
export const validarFormOferta = (form: {
  tipo: TipoOfertaLocal;
  titulo: string;
  valor: string;
  codigo: string;
  regra: string;
  limitePeriodo?: PeriodoLimiteUso | "";
  limiteVezes?: string;
}): Partial<Record<CampoOferta, string>> => {
  const erros: Partial<Record<CampoOferta, string>> = {};
  if (!form.titulo.trim()) erros.titulo = "Informe o nome da oferta";
  if (form.tipo !== "brinde" && !form.valor.trim()) erros.valor = "Informe o valor";
  if (!/^[A-Z0-9]{4,8}$/.test(form.codigo.trim().toUpperCase())) {
    erros.codigo = "O código tem de 4 a 8 letras ou números";
  }
  const regra = form.regra.trim();
  if (!regra) erros.regra = "A regra é obrigatória";
  else if (regra.length > 280) erros.regra = "A regra pode ter até 280 caracteres";
  if (form.limitePeriodo && !/^[1-9]\d?$/.test(form.limiteVezes ?? "")) {
    erros.limiteUso = "Informe de 1 a 99 vezes";
  }
  return erros;
};
