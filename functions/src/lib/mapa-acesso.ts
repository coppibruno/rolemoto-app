import {configRepository} from "../repositories";
import {normalizarApelido} from "./identificador";
import {erroDe, log} from "./log";

/**
 * SPEC 082 — liberação parcial do Mapa. Só quem está na lista (por apelido), admins e, se o doc
 * `config/mapa` tiver `todos: true`, todo mundo usam o Mapa. Quem não está na lista continua com o
 * Explorar de sempre.
 *
 * `config/mapa` = {todos?: boolean, apelidos?: string[]} amplia a lista sem deploy.
 */
export const APELIDOS_MAPA_PADRAO = [
  "rique.adventure",
  "coppiz900",
  "kistnerkevin",
  "alemão",
  "larifer",
];

export type ConfigMapa = {todos: boolean; apelidos: string[]};

/** Sem `@`, sem acento, minúsculo: "@Alemão" e "alemao" são a mesma pessoa. */
export const chaveApelido = (valor: string): string =>
  normalizarApelido(valor).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const lerConfigMapa = (dados: unknown): ConfigMapa => {
  const bruto = dados && typeof dados === "object" ? dados as Record<string, unknown> : {};
  const extras = Array.isArray(bruto.apelidos) ?
    bruto.apelidos.filter((a): a is string => typeof a === "string") :
    [];
  return {
    todos: bruto.todos === true,
    apelidos: [...new Set([...APELIDOS_MAPA_PADRAO, ...extras])],
  };
};

export const mapaLiberadoPara = (
  usuario: {apelido?: string; admin?: boolean} | null | undefined,
  config: ConfigMapa,
): boolean => {
  if (!usuario) return false;
  if (usuario.admin === true || config.todos) return true;
  const apelido = chaveApelido(usuario.apelido ?? "");
  return apelido !== "" && config.apelidos.some((a) => chaveApelido(a) === apelido);
};

const CACHE_MS = 60 * 1000;
let cache: {valor: ConfigMapa; ate: number} | null = null;

export const carregarConfigMapa = async (): Promise<ConfigMapa> => {
  if (cache && cache.ate > Date.now()) return cache.valor;
  try {
    const valor = lerConfigMapa(await configRepository.ler("mapa"));
    cache = {valor, ate: Date.now() + CACHE_MS};
    return valor;
  } catch (error) {
    log.warn("Mapa", "Falha ao ler config/mapa; usando só a lista padrão", erroDe(error));
    return lerConfigMapa(null);
  }
};
