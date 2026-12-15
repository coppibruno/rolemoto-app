/**
 * SPEC 084 §4 — moderação do anúncio pela OpenAI (Chat Completions, saída estruturada).
 * Grava só o veredito e o modelo; o prompt não é guardado.
 */
import {CATEGORIAS, PROIBIDOS} from "./categorias";
import type {Anuncio} from "../../types/marketplace";

const URL_OPENAI = "https://api.openai.com/v1/chat/completions";
const TIMEOUT_MS = 25_000;
const MAX_FOTOS_IA = 4;

export type VereditoIa = {
  veredito: "aprovado" | "recusado";
  motivo: string;
  categoriaSugerida: string | null;
};

export type ResultadoIa =
  | {ok: true; resultado: VereditoIa; modelo: string}
  | {ok: false; erro: string; modelo: string};

const ESQUEMA = {
  name: "moderacao_anuncio",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["veredito", "motivo", "categoriaSugerida"],
    properties: {
      veredito: {type: "string", enum: ["aprovado", "recusado"]},
      motivo: {type: "string"},
      categoriaSugerida: {type: ["string", "null"]},
    },
  },
};

export const promptSistema = (): string => [
  "Você modera anúncios de um marketplace brasileiro de motociclismo",
  "(classificados entre pessoas).",
  "Aprove quando o anúncio for de item de moto ou motociclismo, legal e honesto.",
  "Recuse quando:",
  "1) o item não tem relação com moto/motociclismo;",
  `2) for proibido: ${PROIBIDOS.join("; ")};`,
  "3) as fotos claramente não mostram o item descrito;",
  "4) o texto tiver telefone, WhatsApp, e-mail, link/URL, @ de rede social ou conteúdo ofensivo.",
  "Categoria errada NÃO é motivo de recusa:",
  "só sugira a certa em categoriaSugerida (id), senão null.",
  `Categorias (id: subcategorias): ${CATEGORIAS.map((c) =>
    `${c.id}: ${c.subcategorias.map((s) => s.nome).join(", ")}`).join(" | ")}.`,
  "O motivo é uma frase curta em português do Brasil, dirigida ao admin.",
].join("\n");

export const textoDoAnuncio = (a: Anuncio): string => {
  const linhas = [
    `Categoria: ${a.categoria} / ${a.subcategoria}`,
    `Título: ${a.titulo}`,
    `Preço: R$ ${(a.preco / 100).toFixed(2)}`,
    a.condicao ? `Condição: ${a.condicao}` : "",
    a.tamanho ? `Tamanho: ${a.tamanho}` : "",
    a.marcaItem ? `Marca do item: ${a.marcaItem}` : "",
    a.moto ?
      `Moto: ${a.moto.marcaNome} ${a.moto.modeloNome}, ${a.moto.ano}, ${a.moto.km} km, ` +
        `documentação ${a.moto.documentacao}` :
      "",
    `Descrição: ${a.descricao ?? "(sem descrição)"}`,
  ];
  return linhas.filter(Boolean).join("\n");
};

/** Lê e valida a saída do modelo. `null` = resposta inválida. */
export const lerVeredito = (conteudo: unknown): VereditoIa | null => {
  if (typeof conteudo !== "string") return null;
  let bruto: unknown;
  try {
    bruto = JSON.parse(conteudo);
  } catch {
    return null;
  }
  if (!bruto || typeof bruto !== "object") return null;
  const o = bruto as Record<string, unknown>;
  if (o.veredito !== "aprovado" && o.veredito !== "recusado") return null;
  const categoria = typeof o.categoriaSugerida === "string" &&
    CATEGORIAS.some((c) => c.id === o.categoriaSugerida) ? o.categoriaSugerida : null;
  return {
    veredito: o.veredito,
    motivo: typeof o.motivo === "string" ? o.motivo.slice(0, 300) : "",
    categoriaSugerida: categoria,
  };
};

const chamar = async (
  chave: string,
  modelo: string,
  anuncio: Anuncio,
  urlsFotos: string[],
): Promise<VereditoIa> => {
  const resposta = await fetch(URL_OPENAI, {
    method: "POST",
    headers: {"Content-Type": "application/json", "Authorization": `Bearer ${chave}`},
    body: JSON.stringify({
      model: modelo,
      response_format: {type: "json_schema", json_schema: ESQUEMA},
      messages: [
        {role: "system", content: promptSistema()},
        {
          role: "user",
          content: [
            {type: "text", text: textoDoAnuncio(anuncio)},
            ...urlsFotos.slice(0, MAX_FOTOS_IA).map((url) => ({
              type: "image_url",
              image_url: {url, detail: "low"},
            })),
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const corpo = await resposta.json().catch(() => null) as
    {choices?: {message?: {content?: unknown}}[]; error?: {message?: string}} | null;
  if (!resposta.ok) {
    throw new Error(`OpenAI ${resposta.status}: ${corpo?.error?.message ?? "sem detalhe"}`);
  }
  const veredito = lerVeredito(corpo?.choices?.[0]?.message?.content);
  if (!veredito) throw new Error("Resposta inválida da IA");
  return veredito;
};

/** Uma chamada e uma nova tentativa. Nunca lança. Sem chave, devolve falha. */
export const moderarComIa = async (
  anuncio: Anuncio,
  urlsFotos: string[],
  modelo: string,
): Promise<ResultadoIa> => {
  const chave = (process.env.OPENAI_API_KEY ?? "").trim();
  if (!chave) return {ok: false, erro: "OPENAI_API_KEY não configurada", modelo};
  let ultimoErro = "";
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      return {ok: true, resultado: await chamar(chave, modelo, anuncio, urlsFotos), modelo};
    } catch (error) {
      ultimoErro = error instanceof Error ? error.message : String(error);
    }
  }
  return {ok: false, erro: ultimoErro.slice(0, 300), modelo};
};
