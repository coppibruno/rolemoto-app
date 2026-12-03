import type {
  CategoriaCatalogo,
  CategoriaLocal,
  CategoriaServico,
  TipoLocal,
} from "../types/local";
import {
  CATEGORIA_LEGADA_OFICINA,
  CATEGORIAS_LOCAL,
  CATEGORIAS_SERVICO,
} from "../types/local";

/**
 * SPEC 075 — Locais e serviços dividem a coleção `locais`.
 * Leitura tolerante: sem `tipo`, o documento é local, exceto a categoria
 * antiga `oficina`, que já conta como serviço antes do backfill.
 */

export const isCategoriaLocal = (valor: unknown): valor is CategoriaLocal =>
  typeof valor === "string" && (CATEGORIAS_LOCAL as string[]).includes(valor);

export const isCategoriaServico = (valor: unknown): valor is CategoriaServico =>
  typeof valor === "string" && (CATEGORIAS_SERVICO as string[]).includes(valor);

export const isTipoLocal = (valor: unknown): valor is TipoLocal =>
  valor === "local" || valor === "servico";

export const categoriaValidaPara = (
  tipo: TipoLocal,
  valor: unknown,
): valor is CategoriaCatalogo =>
  tipo === "servico" ? isCategoriaServico(valor) : isCategoriaLocal(valor);

type DocTipo = {tipo?: unknown; categoria?: unknown};

export const tipoDoDocumento = (data: DocTipo): TipoLocal => {
  if (isTipoLocal(data.tipo)) {
    return data.tipo;
  }
  if (data.categoria === CATEGORIA_LEGADA_OFICINA || isCategoriaServico(data.categoria)) {
    return "servico";
  }
  return "local";
};

export const categoriaDoDocumento = (data: DocTipo): CategoriaCatalogo => {
  const tipo = tipoDoDocumento(data);
  if (data.categoria === CATEGORIA_LEGADA_OFICINA) {
    return "oficina_mecanica";
  }
  if (categoriaValidaPara(tipo, data.categoria)) {
    return data.categoria;
  }
  return tipo === "servico" ? "oficina_mecanica" : "posto";
};

export const ehServico = (item: {tipo?: TipoLocal}): boolean =>
  item.tipo === "servico";

/** `tipo` ausente conta como local. */
export const ehLocal = (item: {tipo?: TipoLocal}): boolean => !ehServico(item);

export const filtrarPorTipo = <T extends {tipo?: TipoLocal}>(
  itens: T[],
  tipo: TipoLocal,
): T[] => itens.filter((item) => (tipo === "servico" ? ehServico(item) : ehLocal(item)));

export type PatchMigracaoServico = {
  tipo: TipoLocal;
  categoria?: CategoriaServico;
};

/**
 * Patch do script de migração. `null` quando o documento já está certo,
 * o que deixa a segunda rodada sem escrita.
 */
export const patchMigracaoServico = (data: DocTipo): PatchMigracaoServico | null => {
  if (data.categoria === CATEGORIA_LEGADA_OFICINA) {
    return {tipo: "servico", categoria: "oficina_mecanica"};
  }
  if (isTipoLocal(data.tipo)) {
    return null;
  }
  return {tipo: isCategoriaServico(data.categoria) ? "servico" : "local"};
};
