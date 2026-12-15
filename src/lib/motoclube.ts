import type { PapelMotoclube } from "@/types/motoclube";
import { HORA_OCULTA } from "./sigilo-saida";

/** SPEC 078 — textos e formatos do motoclube. */

export const rotuloPapel = (papel: PapelMotoclube, cargo: string | null): string =>
  cargo || (papel === "lider" ? "Líder" : papel === "admin" ? "Admin" : "Membro");

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "membro desde mar/2026". */
export const membroDesde = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `membro desde ${MESES[d.getMonth()]}/${d.getFullYear()}`;
};

export const formatarKm = (km: number): string =>
  km >= 10000 ? `${(km / 1000).toFixed(1).replace(".", ",")} mil` : km.toLocaleString("pt-BR");

export const formatarDistancia = (km: number | null): string | null =>
  km === null ? null : km < 1 ? "aqui perto" : `${km.toLocaleString("pt-BR")} km`;

export const urlClube = (slug: string): string => `/motoclubes/${encodeURIComponent(slug)}`;

/** Data curta do rolê: "sáb, 13/12 · 08:00". */
export const dataRole = (iso: string, oculta = false): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dia = d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
  const hora = oculta
    ? HORA_OCULTA
    : d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${dia.replace(".", "")} · ${hora}`;
};
