import type { AcessoEvento, TipoEvento } from "@/types/evento";

export const COPY_ABERTO = "Inscrições abertas para novos participantes";
export const COPY_ENCERRADO = "Este evento já encerrou";
export const COPY_ABERTO_CURTO = "Inscrições abertas";
export const COPY_MICROCOPY =
  "A inscrição é imediata. Evento pago pede confirmação do ingresso no app.";
export const COPY_PRIMEIRO_PILOTO = "Seja o primeiro a confirmar presença";
export const COPY_GRADE_LABEL = "Presenças";
export const COPY_GRADE_SINGULAR = "inscrito";
export const COPY_GRADE_PLURAL = "inscritos";
export const COPY_CTA = "Participar do evento";
export const COPY_CTA_SUB = "Abrir o evento e se inscrever";
export const COPY_INFORMACOES_MAX = 220;
export const COPY_VER_EVENTO = "Ver evento";
export const COPY_LINK_COPIADO = "Link copiado";
export const COPY_PILL = "Convite aberto";
export const COPY_FICHA = "Detalhes do evento";

export const LABELS_TIPO_EVENTO: Record<TipoEvento, string> = {
  moto_point: "Moto Point",
  track_day: "Track Day / Pista",
  cafe_pilotos: "Café dos Pilotos",
  exposicao_custom: "Exposição & Custom",
  festival: "Festival / Moto fest",
  beneficente: "Beneficente",
  festa_clube: "Festa de clube",
};

/** Faixa de números do convite. */
export const LABELS_ENTRADA_CURTA: Record<AcessoEvento, string> = {
  gratis: "Franca",
  ingresso: "Com ingresso",
};

/** "8 h", "2 dias". */
export const duracaoEvento = (inicioIso: string, fimIso: string | null): string | null => {
  if (!fimIso) return null;
  const horas = Math.round((Date.parse(fimIso) - Date.parse(inicioIso)) / 3_600_000);
  if (!Number.isFinite(horas) || horas <= 0) return null;
  if (horas < 24) return `${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? "1 dia" : `${dias} dias`;
};

export const LABELS_ACESSO_EVENTO: Record<AcessoEvento, string> = {
  gratis: "Entrada franca",
  ingresso: "Ingresso",
};
