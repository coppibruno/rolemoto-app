import { api } from "@/lib/api";
import type { FiltrosFeed } from "../types";

export type ItemFoto = {
  albumId: string;
  url: string;
  createdAt: string;
  evento: {
    id: string;
    titulo: string;
    capaUrl: string;
    dataInicio: string;
    cidade: string;
    distanciaKm: number | null;
  };
  fotografo: { uid: string; apelido: string; fotoUrl: string } | null;
};

export type PaginaFotos = { itens: ItemFoto[]; proximoCursor: string | null };

export type EventoPublicavel = {
  id: string;
  titulo: string;
  capaUrl: string;
  dataInicio: string;
  cidade: string;
  meusAlbuns: number;
};

export const filtrosParaFotos = (
  filtros: Pick<FiltrosFeed, "ponto" | "raioKm" | "busca">,
  cursor: string | null,
): string | null => {
  if (!filtros.ponto) return null;
  const qs = new URLSearchParams();
  qs.set("lat", String(filtros.ponto.lat));
  qs.set("lng", String(filtros.ponto.lng));
  if (filtros.raioKm) qs.set("raioKm", String(filtros.raioKm));
  if (filtros.busca.trim()) qs.set("q", filtros.busca.trim());
  if (cursor) qs.set("cursor", cursor);
  return qs.toString();
};

export const fotosService = {
  listar: (query: string) => api<PaginaFotos>(`/fotos?${query}`),
  eventosPublicaveis: (busca: string) =>
    api<{ passados: EventoPublicavel[]; proximos: EventoPublicavel[] }>(
      `/fotos/eventos-publicaveis${busca.trim() ? `?busca=${encodeURIComponent(busca.trim())}` : ""}`,
    ),
};
