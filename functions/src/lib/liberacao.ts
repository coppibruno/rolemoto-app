import type {Liberacao} from "../types/liberacao";

/** Liberação vale quando ativa e dentro da validade (se houver). */
export const liberacaoVigente = (
  liberacao: Liberacao | null | undefined,
  agora: Date = new Date(),
): boolean => {
  if (!liberacao || liberacao.ativo !== true) return false;
  if (!liberacao.ate) return true;
  const fim = Date.parse(liberacao.ate);
  return Number.isFinite(fim) && fim >= agora.getTime();
};

/** Monta a liberação gravada pelo admin (`ate` opcional, ISO). */
export const montarLiberacao = (
  adminUid: string,
  ativo: boolean,
  ate: string | null | undefined,
  agora: Date = new Date(),
): Liberacao => ({
  ativo,
  liberadoPor: adminUid,
  liberadoEm: agora.toISOString(),
  ...(ate ? {ate} : {}),
});

/** Valida `{ativo, ate?}` do corpo do admin. `ate` precisa ser uma data futura válida. */
export const lerCorpoLiberacao = (
  body: unknown,
  agora: Date = new Date(),
): {ok: true; ativo: boolean; ate: string | null} | {ok: false; erro: string} => {
  const bruto = body && typeof body === "object" ? body as Record<string, unknown> : {};
  if (typeof bruto.ativo !== "boolean") return {ok: false, erro: "ativo é obrigatório"};
  if (bruto.ate === undefined || bruto.ate === null || bruto.ate === "") {
    return {ok: true, ativo: bruto.ativo, ate: null};
  }
  if (typeof bruto.ate !== "string") return {ok: false, erro: "validade inválida"};
  const fim = Date.parse(bruto.ate);
  if (!Number.isFinite(fim)) return {ok: false, erro: "validade inválida"};
  if (bruto.ativo && fim <= agora.getTime()) {
    return {ok: false, erro: "A validade precisa ser uma data futura"};
  }
  return {ok: true, ativo: bruto.ativo, ate: new Date(fim).toISOString()};
};
