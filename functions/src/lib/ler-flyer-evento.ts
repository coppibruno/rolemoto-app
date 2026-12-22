import type {AcessoEvento, TipoEvento} from "../types/evento";
import {erroDe, log} from "./log";
import {ymdSaoPaulo} from "./quando";
import {instanteDoJsonLd, MAX_DURACAO_EVENTO_MS} from "./sugestoes-evento/datas-evento";
import {linkDaLegenda} from "./sugestoes-evento/ler-cartaz-instagram";
import {tituloCurto} from "./sugestoes-evento/texto-sugestao-evento";

/**
 * SPEC 091 AP10 — lê o flyer com a API da OpenAI e devolve um RASCUNHO para o
 * formulário. Preenche o que achar e deixa o resto vazio; nada é publicado.
 */

export const LIMITE_LEITURAS_FLYER_DIA = 10;
export const TIMEOUT_FLYER_MS = 20_000;
const MODELO_PADRAO = "gpt-6-luna";
const MAX_ANTECEDENCIA_MS = 2 * 366 * 24 * 60 * 60 * 1000;
const UFS_SUL = new Set(["SC", "PR", "RS"]);

const TIPOS: TipoEvento[] = [
  "moto_point",
  "track_day",
  "cafe_pilotos",
  "exposicao_custom",
  "festival",
  "beneficente",
  "festa_clube",
];

export type RascunhoFlyer = {
  titulo: string;
  /** ISO, ou `null` quando o flyer não traz data. */
  abertura: string | null;
  encerramento: string | null;
  tipo: TipoEvento | null;
  acesso: AcessoEvento | null;
  /** Só quando a legenda foi colada (o link na bio não conta). */
  linkIngresso: string | null;
  lugar: string;
  cidade: string;
  /** Sigla do estado; `""` quando o flyer não diz. */
  uf: string;
  /** O flyer aponta um estado fora de SC, PR e RS (o mapa só cobre o Sul). */
  foraDoSul: boolean;
};

export type ResultadoLeituraFlyer =
  | {ok: true; rascunho: RascunhoFlyer; ms: number}
  | {ok: false; motivo: "indisponivel" | "cota" | "falha" | "timeout"; ms: number};

const textoDe = (valor: unknown, teto: number): string =>
  typeof valor === "string" ? valor.replace(/\s+/g, " ").trim().slice(0, teto) : "";

const instanteDe = (valor: unknown): string | null => {
  if (typeof valor !== "string" || !valor.trim()) return null;
  const texto = valor.trim();
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(texto)) {
    const ms = Date.parse(texto);
    return Number.isNaN(ms) ? null : new Date(ms).toISOString();
  }
  return instanteDoJsonLd(texto, "12:00");
};

const jsonDe = (texto: string): unknown => {
  try {
    return JSON.parse(texto.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim());
  } catch {
    return null;
  }
};

/** Valida o JSON do modelo. Sem rede, sem exigir data futura. */
export const lerRascunhoFlyer = (
  entrada: unknown,
  opcoes: {legenda?: string; agora?: Date} = {},
): RascunhoFlyer | null => {
  const bruto = typeof entrada === "string" ? jsonDe(entrada) : entrada;
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const dados = bruto as Record<string, unknown>;
  const limite = (opcoes.agora ?? new Date()).getTime() + MAX_ANTECEDENCIA_MS;
  const lida = instanteDe(dados.abertura);
  // Longe demais é ano chutado: melhor a pessoa preencher.
  const abertura = lida && Date.parse(lida) <= limite ? lida : null;
  let encerramento = instanteDe(dados.encerramento);
  if (encerramento && abertura) {
    const delta = Date.parse(encerramento) - Date.parse(abertura);
    if (delta <= 0 || delta > MAX_DURACAO_EVENTO_MS) encerramento = null;
  } else {
    encerramento = null;
  }
  const uf = typeof dados.uf === "string" && /^[A-Za-z]{2}$/.test(dados.uf.trim()) ?
    dados.uf.trim().toUpperCase() :
    "";
  const tipo = typeof dados.tipo === "string" ?
    (dados.tipo === "moto_point_semanal" ? "moto_point" : dados.tipo) :
    "";
  const acesso = dados.acesso === "ingresso" || dados.acesso === "gratis" ? dados.acesso : null;
  const titulo = dados.titulo ? tituloCurto(textoDe(dados.titulo, 120)) : "";
  const rascunho: RascunhoFlyer = {
    titulo,
    abertura,
    encerramento,
    tipo: (TIPOS as string[]).includes(tipo) ? tipo as TipoEvento : null,
    acesso,
    linkIngresso: acesso === "ingresso" && opcoes.legenda ?
      linkDaLegenda(opcoes.legenda) :
      null,
    lugar: textoDe(dados.lugar, 300),
    cidade: textoDe(dados.cidade, 120),
    uf,
    foraDoSul: uf !== "" && !UFS_SUL.has(uf),
  };
  const algo = rascunho.titulo || rascunho.abertura || rascunho.lugar || rascunho.cidade;
  return algo ? rascunho : null;
};

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["titulo", "abertura", "encerramento", "tipo", "acesso", "lugar", "cidade", "uf"],
  properties: {
    titulo: {type: ["string", "null"]},
    abertura: {type: ["string", "null"]},
    encerramento: {type: ["string", "null"]},
    tipo: {type: ["string", "null"], enum: [...TIPOS, null]},
    acesso: {type: ["string", "null"], enum: ["gratis", "ingresso", null]},
    lugar: {type: ["string", "null"]},
    cidade: {type: ["string", "null"]},
    uf: {type: ["string", "null"]},
  },
};

/** O modelo não sabe que dia é hoje: sem isso, chuta o ano pelo dia da semana. */
export const instrucaoFlyer = (agora: Date): string => [
  "Você lê o flyer de um evento de motociclismo no Brasil e devolve só JSON.",
  "Preencha apenas o que o flyer mostra; o que não aparecer vira null. Não invente.",
  "abertura e encerramento no formato YYYY-MM-DDTHH:mm, horário de Brasília.",
  "Se o flyer traz o dia mas não a hora, devolva só YYYY-MM-DD (não vire null).",
  `Hoje é ${ymdSaoPaulo(agora)}.`,
  "Se o flyer não traz o ano, use o próximo ano em que a data ainda não passou:",
  "o ano atual ou o seguinte, mesmo que o dia da semana escrito não bata.",
  "tipo: moto_point, track_day, cafe_pilotos, exposicao_custom, " +
    "festival, beneficente ou festa_clube.",
  "acesso: ingresso quando há valor, lote ou venda; gratis quando diz entrada franca; senão null.",
  "lugar: nome do local ou endereço como escrito; cidade e uf (sigla do estado).",
  "titulo curto, sem emojis.",
].join(" ");

export const modeloFlyer = (): string => (process.env.OPENAI_MODEL ?? "").trim() || MODELO_PADRAO;

export const leituraFlyerDisponivel = (): boolean =>
  Boolean((process.env.OPENAI_API_KEY ?? "").trim());

/**
 * Uma chamada à OpenAI com a imagem em base64. `chegouNaOpenAI` diz se a
 * requisição saiu (conta no limite diário); falha de rede antes não conta.
 */
export const lerFlyerComOpenAI = async (
  imagem: {bytes: Buffer; contentType: string},
  legenda: string,
): Promise<ResultadoLeituraFlyer & {chegouNaOpenAI: boolean}> => {
  const inicio = Date.now();
  const ms = (): number => Date.now() - inicio;
  const chave = (process.env.OPENAI_API_KEY ?? "").trim();
  if (!chave) return {ok: false, motivo: "indisponivel", ms: 0, chegouNaOpenAI: false};
  const modelo = modeloFlyer();
  let resposta: Response;
  try {
    resposta = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {"Content-Type": "application/json", "Authorization": `Bearer ${chave}`},
      body: JSON.stringify({
        model: modelo,
        messages: [
          {role: "system", content: instrucaoFlyer(new Date())},
          {
            role: "user",
            content: [
              {type: "text", text: "Leia este flyer."},
              {
                type: "image_url",
                image_url: {
                  url: `data:${imagem.contentType};base64,${imagem.bytes.toString("base64")}`,
                },
              },
            ],
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {name: "flyer_evento", strict: true, schema: SCHEMA},
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_FLYER_MS),
    });
  } catch (error) {
    const timeout = (error as {name?: string}).name === "TimeoutError" ||
      (error as {name?: string}).name === "AbortError";
    log.warn("LerFlyer", "Chamada à OpenAI falhou", {modelo, ...erroDe(error)});
    return {ok: false, motivo: timeout ? "timeout" : "falha", ms: ms(), chegouNaOpenAI: timeout};
  }
  const corpo = await resposta.json().catch(() => null) as
    {choices?: {message?: {content?: unknown}}[]} | null;
  if (resposta.status === 429) {
    log.warn("LerFlyer", "Cota da OpenAI esgotada", {modelo});
    return {ok: false, motivo: "cota", ms: ms(), chegouNaOpenAI: true};
  }
  if (!resposta.ok) {
    log.warn("LerFlyer", "OpenAI recusou a leitura", {modelo, status: resposta.status});
    return {ok: false, motivo: "falha", ms: ms(), chegouNaOpenAI: true};
  }
  const conteudo = corpo?.choices?.[0]?.message?.content;
  const rascunho = typeof conteudo === "string" ? lerRascunhoFlyer(conteudo, {legenda}) : null;
  if (!rascunho) return {ok: false, motivo: "falha", ms: ms(), chegouNaOpenAI: true};
  return {ok: true, rascunho: {...rascunho,
    linkIngresso: rascunho.acesso === "ingresso" && legenda ?
      linkDaLegenda(legenda) : null}, ms: ms(), chegouNaOpenAI: true};
};
