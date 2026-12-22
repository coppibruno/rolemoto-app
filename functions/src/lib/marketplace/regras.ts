/**
 * SPEC 084 — regras puras do Marketplace (sem Firestore): validação, palavras-chave,
 * limites, transições de estado e filtros da vitrine.
 */
import {haversineKm} from "../geo";
import {geohash} from "../relampago";
import {categoriaPorId} from "./categorias";
import {
  CONDICOES,
  DOCUMENTACOES,
  type Anuncio,
  type Condicao,
  type ConfigMarketplace,
  type DadosAnuncio,
  type DadosMoto,
  type Documentacao,
  type EstadoAnuncio,
  type FotoAnuncio,
} from "../../types/marketplace";

export const DIA_MS = 24 * 60 * 60 * 1000;
export const MAX_FOTOS = 10;
export const LIMITE_TITULO = 80;
export const MIN_TITULO = 5;
export const LIMITE_DESCRICAO = 2000;
export const LIMITE_MARCA_ITEM = 40;
export const LIMITE_MENSAGEM = 1000;
export const PRECO_MAX_CENTAVOS = 100_000_000 * 100;
export const DIAS_VENDIDO_VISIVEL = 7;
export const DIAS_APAGAR = 90;
export const DIAS_AVISO_EXPIRACAO = 3;
export const RAIOS_KM = [25, 50, 100, 300] as const;
export const RAIO_PADRAO_KM = 100;
export const TEXTO_INTERESSE_PADRAO = "Olá, ainda está disponível?";

export const CONFIG_PADRAO: ConfigMarketplace = {
  ativo: false,
  moderacaoIa: false,
  modeloIa: "gpt-6-luna",
  limiteDiario: 5,
  limiteAtivos: 30,
  diasExpiracao: 30,
};

/** Estados que contam no teto de "ativos" (Q21). */
export const ESTADOS_CONTAM_ATIVOS: EstadoAnuncio[] = [
  "em_analise", "ativo", "reservado", "pausado",
];
/** Estados que aparecem na vitrine (Q30). */
export const ESTADOS_VITRINE: EstadoAnuncio[] = ["ativo", "reservado"];

export const lerConfigMarketplace = (dados: unknown): ConfigMarketplace => {
  const bruto = dados && typeof dados === "object" ? dados as Record<string, unknown> : {};
  const num = (v: unknown, padrao: number) =>
    typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : padrao;
  return {
    ativo: bruto.ativo === true,
    moderacaoIa: bruto.moderacaoIa === true,
    modeloIa: typeof bruto.modeloIa === "string" && bruto.modeloIa.trim() ?
      bruto.modeloIa.trim() :
      CONFIG_PADRAO.modeloIa,
    limiteDiario: num(bruto.limiteDiario, CONFIG_PADRAO.limiteDiario),
    limiteAtivos: num(bruto.limiteAtivos, CONFIG_PADRAO.limiteAtivos),
    diasExpiracao: num(bruto.diasExpiracao, CONFIG_PADRAO.diasExpiracao),
  };
};

/**
 * Marketplace aberto para todo usuário logado
 * (a chave `config.ativo` não restringe mais o acesso).
 */
export const marketplaceLiberadoPara = (
  usuario: {admin?: boolean} | null | undefined,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _config?: ConfigMarketplace,
): boolean => Boolean(usuario);

/** Minúsculas, sem acento. */
export const normalizar = (valor: string): string =>
  valor.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Tokens de busca: palavras e também "cg160" para "cg 160". */
export const tokens = (valor: string): string[] =>
  normalizar(valor).split(/[^a-z0-9]+/).filter((t) => t.length > 0);

export const palavrasDoAnuncio = (
  dados: Pick<DadosAnuncio, "titulo" | "marcaItem" | "moto">,
): string[] => {
  const fontes = [
    dados.titulo,
    dados.marcaItem ?? "",
    dados.moto?.marcaNome ?? "",
    dados.moto?.modeloNome ?? "",
  ];
  const set = new Set<string>();
  for (const fonte of fontes) {
    const lista = tokens(fonte);
    lista.forEach((t) => set.add(t));
    for (let i = 0; i < lista.length - 1; i++) set.add(`${lista[i]}${lista[i + 1]}`);
  }
  return [...set].slice(0, 60);
};

/** Termos da busca. O primeiro vai para o `array-contains`, os demais filtram em memória. */
export const termosBusca = (q: string): string[] => tokens(q).slice(0, 6);

/** Todos os termos têm de bater (prefixo também vale: "jaq" acha "jaqueta"). */
export const casaBusca = (palavras: readonly string[], termos: readonly string[]): boolean =>
  termos.every((t) => palavras.some((p) => p === t || p.startsWith(t)));

/** ~1 km: duas casas decimais. */
export const arredondarCoord = (valor: number): number => Math.round(valor * 100) / 100;

const texto = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const bool = (v: unknown): boolean => v === true;
const inteiro = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;

const validarFotos = (v: unknown): FotoAnuncio[] | string => {
  if (!Array.isArray(v) || v.length === 0) return "Inclua pelo menos 1 foto";
  if (v.length > MAX_FOTOS) return `No máximo ${MAX_FOTOS} fotos`;
  const fotos: FotoAnuncio[] = [];
  for (const item of v) {
    if (!item || typeof item !== "object") return "Foto inválida";
    const f = item as Record<string, unknown>;
    const url = texto(f.url);
    const path = texto(f.path);
    if (!/^https?:\/\//.test(url) || !path.startsWith("marketplace/anuncios/")) {
      return "Foto inválida";
    }
    fotos.push({
      url,
      path,
      largura: Math.max(0, inteiro(f.largura) ?? 0),
      altura: Math.max(0, inteiro(f.altura) ?? 0),
    });
  }
  return fotos;
};

const validarMoto = (v: unknown, anoAtual: number): DadosMoto | string => {
  if (!v || typeof v !== "object") return "Informe os dados da moto";
  const m = v as Record<string, unknown>;
  const marcaId = texto(m.marcaId);
  const marcaNome = texto(m.marcaNome).slice(0, 40);
  const modeloNome = texto(m.modeloNome).slice(0, 80);
  if (!marcaId || !marcaNome) return "Escolha a marca da moto";
  if (!modeloNome) return "Escolha ou digite o modelo da moto";
  const ano = inteiro(m.ano);
  if (ano === null || ano < 1950 || ano > anoAtual + 1) return "Ano da moto inválido";
  const km = inteiro(m.km);
  if (km === null || km < 0 || km > 2_000_000) return "Quilometragem inválida";
  if (!DOCUMENTACOES.includes(m.documentacao as Documentacao)) {
    return "Informe a situação da documentação";
  }
  const cilindrada = inteiro(m.cilindrada);
  const cor = texto(m.cor).slice(0, 30);
  const modeloId = texto(m.modeloId);
  return {
    marcaId,
    marcaNome,
    ...(modeloId ? {modeloId} : {}),
    modeloNome,
    ano,
    km,
    ...(cilindrada && cilindrada > 0 && cilindrada < 5000 ? {cilindrada} : {}),
    ...(cor ? {cor} : {}),
    documentacao: m.documentacao as Documentacao,
    ...(typeof m.unicoDono === "boolean" ? {unicoDono: m.unicoDono} : {}),
    ...(typeof m.revisoesConcessionaria === "boolean" ?
      {revisoesConcessionaria: m.revisoesConcessionaria} :
      {}),
  };
};

export const tituloMoto = (moto: DadosMoto, complemento: string): string =>
  [moto.marcaNome, moto.modeloNome, String(moto.ano), complemento]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .slice(0, LIMITE_TITULO);

/** Valida o corpo de criação/edição (SPEC 084 §3, Q22/Q23). */
export const validarDadosAnuncio = (
  body: unknown,
  agora: number = Date.now(),
): DadosAnuncio | {erro: string} => {
  const b = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const categoria = categoriaPorId(texto(b.categoria));
  if (!categoria) return {erro: "Escolha a categoria"};
  const subcategoria = texto(b.subcategoria);
  if (!categoria.subcategorias.some((s) => s.id === subcategoria)) {
    return {erro: "Escolha a subcategoria"};
  }
  const fotos = validarFotos(b.fotos);
  if (typeof fotos === "string") return {erro: fotos};

  const preco = inteiro(b.preco);
  if (preco === null || preco <= 0 || preco > PRECO_MAX_CENTAVOS) return {erro: "Informe o preço"};

  const cidade = texto(b.cidade).slice(0, 80);
  const uf = texto(b.uf).toUpperCase();
  if (!cidade || !/^[A-Z]{2}$/.test(uf)) return {erro: "Informe a cidade e o estado"};
  const lat = typeof b.lat === "number" ? b.lat : NaN;
  const lng = typeof b.lng === "number" ? b.lng : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return {erro: "Localização inválida"};
  }

  const descricao = texto(b.descricao);
  if (descricao.length > LIMITE_DESCRICAO) {
    return {erro: `A descrição pode ter até ${LIMITE_DESCRICAO} caracteres`};
  }

  const base = {
    categoria: categoria.id,
    subcategoria,
    preco,
    negociavel: bool(b.negociavel),
    aceitaTroca: bool(b.aceitaTroca),
    enviaBrasil: bool(b.enviaBrasil),
    fotos,
    cidade,
    uf,
    lat: arredondarCoord(lat),
    lng: arredondarCoord(lng),
    ...(descricao ? {descricao} : {}),
  };

  if (categoria.id === "motos") {
    const moto = validarMoto(b.moto, new Date(agora).getFullYear());
    if (typeof moto === "string") return {erro: moto};
    const titulo = tituloMoto(moto, texto(b.complementoTitulo) || "");
    return {...base, titulo, moto};
  }

  const titulo = texto(b.titulo).replace(/\s+/g, " ");
  if (titulo.length < MIN_TITULO || titulo.length > LIMITE_TITULO) {
    return {erro: `O título precisa ter de ${MIN_TITULO} a ${LIMITE_TITULO} caracteres`};
  }
  if (!CONDICOES.includes(b.condicao as Condicao)) return {erro: "Informe a condição do item"};
  const tamanho = texto(b.tamanho);
  if (tamanho && !categoria.tamanhos.includes(tamanho)) return {erro: "Tamanho inválido"};
  const marcaItem = texto(b.marcaItem).slice(0, LIMITE_MARCA_ITEM);
  return {
    ...base,
    titulo,
    condicao: b.condicao as Condicao,
    ...(categoria.tamanhos.length > 0 && tamanho ? {tamanho} : {}),
    ...(marcaItem ? {marcaItem} : {}),
  };
};

export const camposDerivados = (dados: DadosAnuncio): {geohash: string; palavras: string[]} => ({
  geohash: geohash(dados.lat, dados.lng, 5),
  palavras: palavrasDoAnuncio(dados),
});

/** Q19: só título, descrição, fotos ou categoria pedem nova análise da IA. */
export const mudouConteudoModerado = (
  antes: Pick<Anuncio, "titulo" | "descricao" | "fotos" | "categoria" | "subcategoria">,
  depois: Pick<DadosAnuncio, "titulo" | "descricao" | "fotos" | "categoria" | "subcategoria">,
): boolean =>
  antes.titulo !== depois.titulo ||
  (antes.descricao ?? "") !== (depois.descricao ?? "") ||
  antes.categoria !== depois.categoria ||
  antes.subcategoria !== depois.subcategoria ||
  antes.fotos.map((f) => f.path).join("|") !== depois.fotos.map((f) => f.path).join("|");

export const diaDe = (agora: number): string => {
  // Dia em America/Sao_Paulo (UTC-3, sem horário de verão).
  const d = new Date(agora - 3 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

export type Contador = {dia: string; criadosNoDia: number};

export const recusaDeCriacao = (
  contador: Contador | null,
  ativos: number,
  config: ConfigMarketplace,
  agora: number,
): string | null => {
  const hoje = diaDe(agora);
  const criadosHoje = contador && contador.dia === hoje ? contador.criadosNoDia : 0;
  if (criadosHoje >= config.limiteDiario) {
    return `Você já criou ${config.limiteDiario} anúncios hoje. Tente amanhã.`;
  }
  if (ativos >= config.limiteAtivos) {
    return `Você já tem ${config.limiteAtivos} anúncios ativos. ` +
      "Pause ou encerre algum para criar outro.";
  }
  return null;
};

/** Transições que o vendedor pode pedir em `POST /anuncios/:id/estado`. */
export const transicaoPermitida = (de: EstadoAnuncio, para: EstadoAnuncio): boolean => {
  const mapa: Partial<Record<EstadoAnuncio, EstadoAnuncio[]>> = {
    ativo: ["reservado", "pausado", "vendido"],
    reservado: ["ativo", "pausado", "vendido"],
    pausado: ["ativo", "vendido"],
  };
  return (mapa[de] ?? []).includes(para);
};

/** Vendido fica visível pelo link por 7 dias (Q30). */
export const visivelPeloLink = (anuncio: Pick<Anuncio, "estado" | "vendidoEm">, agora: number) => {
  if (anuncio.estado === "ativo" || anuncio.estado === "reservado") return true;
  if (anuncio.estado === "vendido" && anuncio.vendidoEm) {
    return agora - Date.parse(anuncio.vendidoEm) <= DIAS_VENDIDO_VISIVEL * DIA_MS;
  }
  return false;
};

export type FiltrosVitrine = {
  q: string;
  categoria?: string;
  subcategoria?: string;
  precoMin?: number;
  precoMax?: number;
  condicao?: Condicao;
  /** `null` = Brasil inteiro. */
  raioKm: number | null;
  lat?: number;
  lng?: number;
  aceitaTroca: boolean;
  marcaId?: string;
  modeloId?: string;
  anoMin?: number;
  anoMax?: number;
  kmMax?: number;
  ordem: "recentes" | "menor_preco" | "perto";
  cursor: number;
};

const numQuery = (v: unknown): number | undefined => {
  if (typeof v !== "string" || v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};
const strQuery = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;

export const lerFiltrosVitrine = (query: Record<string, unknown>): FiltrosVitrine => {
  const raioBruto = strQuery(query.raioKm);
  const raio = raioBruto === "brasil" ? null : numQuery(raioBruto);
  const ordem = query.ordem === "menor_preco" || query.ordem === "perto" ? query.ordem : "recentes";
  const condicao = CONDICOES.includes(query.condicao as Condicao) ?
    query.condicao as Condicao :
    undefined;
  return {
    q: strQuery(query.q)?.slice(0, 80) ?? "",
    categoria: strQuery(query.categoria),
    subcategoria: strQuery(query.subcategoria),
    precoMin: numQuery(query.precoMin),
    precoMax: numQuery(query.precoMax),
    condicao,
    raioKm: raio === undefined ? RAIO_PADRAO_KM : raio,
    lat: numQuery(query.lat),
    lng: numQuery(query.lng),
    aceitaTroca: query.aceitaTroca === "true" || query.aceitaTroca === "1",
    marcaId: strQuery(query.marcaId),
    modeloId: strQuery(query.modeloId),
    anoMin: numQuery(query.anoMin),
    anoMax: numQuery(query.anoMax),
    kmMax: numQuery(query.kmMax),
    ordem,
    cursor: Math.max(0, Math.floor(numQuery(query.cursor) ?? 0)),
  };
};

export const distanciaKm = (a: Pick<Anuncio, "lat" | "lng">, f: FiltrosVitrine): number | null =>
  f.lat === undefined || f.lng === undefined ?
    null :
    haversineKm(f.lat, f.lng, a.lat, a.lng);

/** Filtros em memória (Q26), sobre o que veio do Firestore. */
export const passaFiltros = (a: Anuncio, f: FiltrosVitrine, termos: string[]): boolean => {
  if (!ESTADOS_VITRINE.includes(a.estado)) return false;
  if (f.categoria && a.categoria !== f.categoria) return false;
  if (f.subcategoria && a.subcategoria !== f.subcategoria) return false;
  if (f.precoMin !== undefined && a.preco < f.precoMin) return false;
  if (f.precoMax !== undefined && a.preco > f.precoMax) return false;
  if (f.condicao && a.condicao !== f.condicao) return false;
  if (f.aceitaTroca && !a.aceitaTroca) return false;
  if (f.marcaId && a.moto?.marcaId !== f.marcaId) return false;
  if (f.modeloId && a.moto?.modeloId !== f.modeloId) return false;
  if (f.anoMin !== undefined && (a.moto?.ano ?? 0) < f.anoMin) return false;
  if (f.anoMax !== undefined && (a.moto?.ano ?? Infinity) > f.anoMax) return false;
  if (f.kmMax !== undefined && (a.moto?.km ?? Infinity) > f.kmMax) return false;
  if (termos.length > 0 && !casaBusca(a.palavras, termos)) return false;
  if (f.raioKm !== null && !a.enviaBrasil) {
    const d = distanciaKm(a, f);
    if (d !== null && d > f.raioKm) return false;
  }
  return true;
};

export const ordenarVitrine = (lista: Anuncio[], f: FiltrosVitrine): Anuncio[] => {
  const copia = [...lista];
  if (f.ordem === "menor_preco") {
    copia.sort((a, b) => a.preco - b.preco);
  } else if (f.ordem === "perto" && f.lat !== undefined && f.lng !== undefined) {
    copia.sort((a, b) => (distanciaKm(a, f) ?? 0) - (distanciaKm(b, f) ?? 0));
  } else {
    copia.sort((a, b) => (b.publicadoEm ?? "").localeCompare(a.publicadoEm ?? ""));
  }
  return copia;
};

/** Id determinístico da conversa (uma por anúncio × comprador). */
export const idConversa = (anuncioId: string, compradorId: string): string =>
  `${anuncioId}_${compradorId}`;

export const trechoMensagem = (texto: string): string =>
  texto.replace(/\s+/g, " ").trim().slice(0, 120);
