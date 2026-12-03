/**
 * Leitura de documentos da coleção `config` (ex.: `roleAoVivo`, `comboio`, `sos`).
 * Só leitura: os docs são mantidos pelo console/admin.
 */
export interface ConfigRepository {
  /** `null` se o doc não existe. */
  ler(doc: string): Promise<Record<string, unknown> | null>;
}
