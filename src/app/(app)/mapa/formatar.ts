import { estaAbertoAgora, labelStatusAberto } from "@/lib/horario-local";
import type { CardLocal } from "@/lib/mapa/tipos";

const TZ = "America/Sao_Paulo";

const capitalizar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** "Sáb 20/12 · 08:00". Com a hora em sigilo, só o dia. */
export const formatarQuando = (iso: string, horaOculta = false): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dia = capitalizar(
    new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "short" })
      .format(d)
      .replace(".", ""),
  );
  const data = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
  }).format(d);
  if (horaOculta) return `${dia} ${data}`;
  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return `${dia} ${data} · ${hora}`;
};

export const formatarKm = (km: number): string =>
  km < 10 ? `${km.toFixed(1).replace(".", ",")} km` : `${Math.round(km)} km`;

export const statusAberto = (card: CardLocal): string =>
  labelStatusAberto(card as never);

export const estaAberto = (card: CardLocal): boolean => estaAbertoAgora(card as never);

/** SPEC 083 — "há 7 min". */
export const haMinutos = (iso: string, agora: number = Date.now()): string => {
  const min = Math.max(0, Math.round((agora - Date.parse(iso)) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  return `há ${h} h${min % 60 ? ` ${min % 60} min` : ""}`;
};

export const restanteTexto = (iso: string, agora: number = Date.now()): string => {
  const min = Math.max(0, Math.round((Date.parse(iso) - agora) / 60000));
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
};
