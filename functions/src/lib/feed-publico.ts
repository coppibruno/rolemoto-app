import {configRepository} from "../repositories";
import {erroDe, log} from "./log";

/**
 * `config/feedPublico.ativo`: no começo do app, com poucos usuários, o Início
 * mostra as atividades de todo mundo (não só de quem a pessoa segue), para o
 * piloto novo já ter gente para ver e seguir.
 *
 * Ligado enquanto o doc não existir. Para voltar ao feed só de quem segue,
 * crie `config/feedPublico` com `ativo: false`.
 */

const CACHE_MS = 60 * 1000;

let cache: {valor: boolean; ate: number} | null = null;

export const feedPublicoAtivo = async (): Promise<boolean> => {
  if (cache && cache.ate > Date.now()) return cache.valor;
  let valor = true;
  try {
    const dados = await configRepository.ler("feedPublico");
    valor = dados?.ativo !== false;
  } catch (error) {
    log.warn("Feed", "Falha ao ler config/feedPublico — mantendo o feed público", {
      ...erroDe(error),
    });
  }
  cache = {valor, ate: Date.now() + CACHE_MS};
  return valor;
};

/** Só para testes: esquece o valor guardado. */
export const limparCacheFeedPublico = (): void => {
  cache = null;
};
