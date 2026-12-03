import {configRepository} from "../repositories";
import {erroDe, log} from "./log";
import {
  CONFIG_ROLE_AO_VIVO_PADRAO,
  lerConfigRoleAoVivo,
  type ConfigRoleAoVivo,
} from "./status-role";

/**
 * SPEC 071 — leitura dos docs `config/roleAoVivo`, `config/comboio` e `config/sos`.
 * Cache curto por instância: o doc muda raramente e a listagem chama a cada request.
 * Falha de leitura cai no padrão (30 / 12 / 14) e nas flags desligadas.
 */

const CACHE_MS = 60 * 1000;

type Cache<T> = {valor: T; ate: number} | null;

let cacheConfig: Cache<ConfigRoleAoVivo> = null;
let cacheFlags: Cache<FlagsAoVivo> = null;

export type FlagsAoVivo = {comboio: boolean; sos: boolean};

export const carregarConfigRoleAoVivo = async (): Promise<ConfigRoleAoVivo> => {
  if (cacheConfig && cacheConfig.ate > Date.now()) {
    return cacheConfig.valor;
  }
  try {
    const dados = await configRepository.ler("roleAoVivo");
    const valor = lerConfigRoleAoVivo(dados);
    cacheConfig = {valor, ate: Date.now() + CACHE_MS};
    return valor;
  } catch (error) {
    log.warn("RoleAoVivo", "Falha ao ler config/roleAoVivo — usando padrão", {
      ...erroDe(error),
    });
    return CONFIG_ROLE_AO_VIVO_PADRAO;
  }
};

const flagAtiva = async (doc: string): Promise<boolean> => {
  try {
    const dados = await configRepository.ler(doc);
    return dados?.ativo === true;
  } catch (error) {
    log.warn("RoleAoVivo", "Falha ao ler flag", {doc, ...erroDe(error)});
    return false;
  }
};

/** `config/comboio.ativo` (SPEC 072) e `config/sos.ativo` (SPEC 073). */
export const carregarFlagsAoVivo = async (): Promise<FlagsAoVivo> => {
  if (cacheFlags && cacheFlags.ate > Date.now()) {
    return cacheFlags.valor;
  }
  const [comboio, sos] = await Promise.all([
    flagAtiva("comboio"),
    flagAtiva("sos"),
  ]);
  const valor = {comboio, sos};
  cacheFlags = {valor, ate: Date.now() + CACHE_MS};
  return valor;
};

/** Testes. */
export const limparCacheConfigAoVivo = (): void => {
  cacheConfig = null;
  cacheFlags = null;
};
