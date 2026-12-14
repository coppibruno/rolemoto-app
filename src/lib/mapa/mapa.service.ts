import { api } from "@/lib/api";
import type {
  CardMapa,
  Coord,
  JanelaMapaDias,
  PinoMapa,
  RaioMapaKm,
  RespostaMapa,
  TipoMapa,
  TrajetoMapa,
} from "./tipos";

export type ParamsPinos = {
  lat: number;
  lng: number;
  raioKm: RaioMapaKm;
  tipos: TipoMapa[];
  dias: JanelaMapaDias;
};

export const mapaService = {
  pinos: (p: ParamsPinos) => {
    const qs = new URLSearchParams({
      lat: String(p.lat),
      lng: String(p.lng),
      raioKm: String(p.raioKm),
      tipos: p.tipos.join(","),
      dias: String(p.dias),
    });
    return api<RespostaMapa>(`/mapa?${qs.toString()}`);
  },

  item: (tipo: TipoMapa, id: string) =>
    api<CardMapa>(`/mapa/item/${tipo}/${encodeURIComponent(id)}`),

  /** Rota pelas ruas já guardada ou calculada na hora (Q16). Vazia = linhas retas. */
  rota: async (roleId: string): Promise<Coord[]> => {
    const r = await api<{ pontos: Coord[] }>(`/roles/${encodeURIComponent(roleId)}/rota`);
    return r.pontos ?? [];
  },
};

/** Linhas retas saída → paradas → destino quando a rota por ruas falha. */
export const trajetoReto = (
  trajeto: Coord[],
  paradas: Coord[],
  destino: Coord,
): TrajetoMapa => ({ pontos: trajeto, paradas, destino });

export const pinoPorId = (pinos: readonly PinoMapa[], id: string | null): PinoMapa | null =>
  id ? pinos.find((p) => p.id === id) ?? null : null;
