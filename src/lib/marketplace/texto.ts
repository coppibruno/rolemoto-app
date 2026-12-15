/** Minúsculas, sem acento: mesma normalização do servidor para buscar modelos por prefixo. */
export const normalizarBusca = (valor: string): string =>
  valor.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
