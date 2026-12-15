import {configRepository} from "../../repositories";
import {erroDe, log} from "../log";
import {CONFIG_PADRAO, lerConfigMarketplace} from "./regras";
import type {ConfigMarketplace} from "../../types/marketplace";

const CACHE_MS = 60 * 1000;
let cache: {valor: ConfigMarketplace; ate: number} | null = null;

/** `config/marketplace` com cache de 1 min. Falha ao ler = chave desligada. */
export const carregarConfigMarketplace = async (): Promise<ConfigMarketplace> => {
  if (cache && cache.ate > Date.now()) return cache.valor;
  try {
    const valor = lerConfigMarketplace(await configRepository.ler("marketplace"));
    cache = {valor, ate: Date.now() + CACHE_MS};
    return valor;
  } catch (error) {
    log.warn("Marketplace", "Falha ao ler config/marketplace; usando o padrão", erroDe(error));
    return CONFIG_PADRAO;
  }
};
