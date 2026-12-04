import {haversineKm} from "./calcular-metricas-telemetria";
import {pontoEstaNoSul} from "./regiao-sul";
import type {
  Conquista,
  ConquistaAdmin,
  ConquistaCatalogo,
  ConquistaDados,
  ConquistaUpdate,
  TipoConquista,
} from "../types/conquista";

export const NOME_MIN = 3;
export const NOME_MAX = 48;
export const RAIO_MIN_M = 150;
export const RAIO_MAX_M = 2000;
export const RAIO_PASSO_M = 50;

export const ERRO_NOME = `nome deve ter de ${NOME_MIN} a ${NOME_MAX} caracteres`;
export const ERRO_RAIO =
  `raioMetros deve ir de ${RAIO_MIN_M} a ${RAIO_MAX_M}, de ${RAIO_PASSO_M} em ${RAIO_PASSO_M}`;
export const ERRO_FORA_DO_SUL = "Só cadastramos pontos em SC, PR e RS";
export const ERRO_NOME_REPETIDO = "Já existe uma conquista com esse nome";

export const DURACAO_MIN_S = 60;
export const DURACAO_MAX_S = 21_600;
export const DURACAO_PADRAO_S = 7_200;
export const ERRO_PERTO_DEMAIS = "A e B estão perto demais para este raio";
export const ERRO_DURACAO = "A duração máxima vai de 1 minuto a 6 horas";
export const ERRO_PINO_SEM_B = "Pino não tem ponto B";
export const ERRO_MUDAR_TIPO = "Não dá para mudar o tipo da conquista";
export const ERRO_TIPO = "tipo deve ser pino ou trecho";

type Validado<T> = {ok: true; dados: T} | {ok: false; erro: string};

const MARCAS = /[\u0300-\u036f]/g;

/** Sem acento, minúsculas e um espaço: base da unicidade e da ordem. */
export const nomeNormalizado = (nome: string): string =>
  nome.trim().replace(/\s+/g, " ").toLowerCase().normalize("NFD").replace(MARCAS, "");

const lerNome = (valor: unknown): string | null => {
  if (typeof valor !== "string") return null;
  const nome = valor.trim().replace(/\s+/g, " ");
  return nome.length >= NOME_MIN && nome.length <= NOME_MAX ? nome : null;
};

const isNumero = (valor: unknown): valor is number =>
  typeof valor === "number" && Number.isFinite(valor);

const raioValido = (valor: unknown): valor is number =>
  isNumero(valor) &&
  Number.isInteger(valor) &&
  valor >= RAIO_MIN_M &&
  valor <= RAIO_MAX_M &&
  valor % RAIO_PASSO_M === 0;

const duracaoValida = (valor: unknown): valor is number =>
  isNumero(valor) &&
  Number.isInteger(valor) &&
  valor >= DURACAO_MIN_S &&
  valor <= DURACAO_MAX_S;

/** Os círculos de A e B não se tocam: centros a mais de 2× o raio. */
export const circulosSeparados = (
  a: {lat: number; lng: number},
  b: {lat: number; lng: number},
  raioMetros: number,
): boolean => haversineKm(a.lat, a.lng, b.lat, b.lng) * 1000 > 2 * raioMetros;

const CAMPOS_TRECHO = ["latFim", "lngFim", "duracaoMaxSegundos"] as const;

const temCampoDeTrecho = (o: Record<string, unknown>): boolean =>
  CAMPOS_TRECHO.some((campo) => o[campo] !== undefined);

const validarCoordenada = (
  campo: "lat" | "lng" | "latFim" | "lngFim",
  valor: unknown,
): string | null => {
  const limite = campo === "lat" || campo === "latFim" ? 90 : 180;
  if (!isNumero(valor) || Math.abs(valor) > limite) {
    return `${campo} inválida`;
  }
  return null;
};

export const validarConquistaCriacao = (body: unknown): Validado<ConquistaDados> => {
  const o = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const nome = lerNome(o.nome);
  if (!nome) return {ok: false, erro: ERRO_NOME};
  const erroCoord = validarCoordenada("lat", o.lat) ?? validarCoordenada("lng", o.lng);
  if (erroCoord) return {ok: false, erro: erroCoord};
  if (!raioValido(o.raioMetros)) return {ok: false, erro: ERRO_RAIO};
  const lat = o.lat as number;
  const lng = o.lng as number;
  if (!pontoEstaNoSul(lat, lng)) return {ok: false, erro: ERRO_FORA_DO_SUL};
  const tipo: TipoConquista | null =
    o.tipo === undefined || o.tipo === "pino" ? "pino" : o.tipo === "trecho" ? "trecho" : null;
  if (!tipo) return {ok: false, erro: ERRO_TIPO};
  const raioMetros = o.raioMetros;
  if (tipo === "pino") {
    if (temCampoDeTrecho(o)) return {ok: false, erro: ERRO_PINO_SEM_B};
    return {ok: true, dados: {nome, tipo, lat, lng, raioMetros}};
  }
  const erroB = validarCoordenada("latFim", o.latFim) ?? validarCoordenada("lngFim", o.lngFim);
  if (erroB) return {ok: false, erro: erroB};
  const latFim = o.latFim as number;
  const lngFim = o.lngFim as number;
  if (!pontoEstaNoSul(latFim, lngFim)) return {ok: false, erro: ERRO_FORA_DO_SUL};
  if (!circulosSeparados({lat, lng}, {lat: latFim, lng: lngFim}, raioMetros)) {
    return {ok: false, erro: ERRO_PERTO_DEMAIS};
  }
  const duracaoMaxSegundos =
    o.duracaoMaxSegundos === undefined ? DURACAO_PADRAO_S : o.duracaoMaxSegundos;
  if (!duracaoValida(duracaoMaxSegundos)) return {ok: false, erro: ERRO_DURACAO};
  return {
    ok: true,
    dados: {nome, tipo, lat, lng, raioMetros, latFim, lngFim, duracaoMaxSegundos},
  };
};

/**
 * Body parcial do `PATCH`. O pino final (com o doc atual) é conferido
 * em `pinoFinalNoSul`, porque lat e lng podem vir separados.
 */
export const validarConquistaPatch = (body: unknown): Validado<ConquistaUpdate> => {
  const o = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const dados: ConquistaUpdate = {};
  if (o.nome !== undefined) {
    const nome = lerNome(o.nome);
    if (!nome) return {ok: false, erro: ERRO_NOME};
    dados.nome = nome;
  }
  for (const campo of ["lat", "lng", "latFim", "lngFim"] as const) {
    if (o[campo] === undefined) continue;
    const erro = validarCoordenada(campo, o[campo]);
    if (erro) return {ok: false, erro};
    dados[campo] = o[campo] as number;
  }
  if (o.duracaoMaxSegundos !== undefined) {
    if (!duracaoValida(o.duracaoMaxSegundos)) return {ok: false, erro: ERRO_DURACAO};
    dados.duracaoMaxSegundos = o.duracaoMaxSegundos;
  }
  if (o.raioMetros !== undefined) {
    if (!raioValido(o.raioMetros)) return {ok: false, erro: ERRO_RAIO};
    dados.raioMetros = o.raioMetros;
  }
  if (o.ativa !== undefined) {
    if (typeof o.ativa !== "boolean") return {ok: false, erro: "ativa inválida"};
    dados.ativa = o.ativa;
  }
  if (Object.keys(dados).length === 0) {
    return {ok: false, erro: "Nada para atualizar"};
  }
  return {ok: true, dados};
};

export const pinoFinalNoSul = (atual: Conquista, patch: ConquistaUpdate): boolean =>
  pontoEstaNoSul(patch.lat ?? atual.lat, patch.lng ?? atual.lng);

/**
 * Regras do `PATCH` que dependem do doc atual: o tipo não muda, pino não ganha B,
 * e o trecho final (A, B e raio) continua no Sul e com os círculos separados.
 */
export const erroPatchComAtual = (
  atual: Conquista,
  patch: ConquistaUpdate,
  body: unknown,
): string | null => {
  const o = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (o.tipo !== undefined && o.tipo !== atual.tipo) return ERRO_MUDAR_TIPO;
  if (!pinoFinalNoSul(atual, patch)) return ERRO_FORA_DO_SUL;
  if (atual.tipo === "pino") {
    return temCampoDeTrecho(o) ? ERRO_PINO_SEM_B : null;
  }
  const latFim = patch.latFim ?? atual.latFim;
  const lngFim = patch.lngFim ?? atual.lngFim;
  if (latFim === undefined || lngFim === undefined) return ERRO_PINO_SEM_B;
  if (!pontoEstaNoSul(latFim, lngFim)) return ERRO_FORA_DO_SUL;
  const a = {lat: patch.lat ?? atual.lat, lng: patch.lng ?? atual.lng};
  if (!circulosSeparados(a, {lat: latFim, lng: lngFim}, patch.raioMetros ?? atual.raioMetros)) {
    return ERRO_PERTO_DEMAIS;
  }
  return null;
};

/** Outro doc (arquivado ou não) já usa o nome normalizado. */
export const nomeEmUso = (
  catalogo: Conquista[],
  nome: string,
  ignorarId?: string,
): boolean => {
  const alvo = nomeNormalizado(nome);
  return catalogo.some((c) => c.id !== ignorarId && nomeNormalizado(c.nome) === alvo);
};

export const ordenarPorNome = <T extends {nome: string}>(itens: T[]): T[] =>
  [...itens].sort((a, b) => {
    const na = nomeNormalizado(a.nome);
    const nb = nomeNormalizado(b.nome);
    if (na < nb) return -1;
    return na > nb ? 1 : 0;
  });

/** Formato de hoje, sem `tipo`: o que o app antigo entende (só pinos chegam nele). */
export const paraCatalogo = (c: Conquista): ConquistaCatalogo => ({
  id: c.id,
  nome: c.nome,
  lat: c.lat,
  lng: c.lng,
  raioMetros: c.raioMetros,
});

/** Formato com `tipo` e, no trecho, B e a duração (SPEC 077 §5.1). */
export const paraCatalogoComTipo = (c: Conquista): ConquistaCatalogo =>
  c.tipo === "trecho" ?
    {
      ...paraCatalogo(c),
      tipo: "trecho",
      latFim: c.latFim,
      lngFim: c.lngFim,
      duracaoMaxSegundos: c.duracaoMaxSegundos ?? DURACAO_PADRAO_S,
    } :
    {...paraCatalogo(c), tipo: "pino"};

export const paraAdmin = (c: Conquista): ConquistaAdmin => ({
  ...paraCatalogoComTipo(c),
  ativa: c.ativa,
});

/** `?tipos=pino,trecho`. Sem parâmetro, só pino. Tipo desconhecido é ignorado. */
export const tiposDoCatalogo = (valor: unknown): Set<TipoConquista> | null => {
  if (typeof valor !== "string" || !valor.trim()) return null;
  const tipos = new Set<TipoConquista>();
  for (const parte of valor.split(",")) {
    const t = parte.trim();
    if (t === "pino" || t === "trecho") tipos.add(t);
  }
  return tipos.size > 0 ? tipos : null;
};
