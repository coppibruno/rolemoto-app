/**
 * SPEC 091 Q27 / SPEC 092 AM15 — liberação manual do painel completo.
 * Mesmo formato em `organizador.plano` e no `plano` do negócio. Hoje o admin
 * liga à mão; quando houver cobrança, só muda quem liga o campo.
 */
export interface Liberacao {
  ativo: boolean;
  /** uid do admin, ou `"migracao"`. */
  liberadoPor: string;
  liberadoEm: string;
  /** Validade opcional (ISO). Ausente = sem fim. */
  ate?: string | null;
}
