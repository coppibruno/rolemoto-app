import { api } from "@/lib/api";
import { hashPontosViagem, type Coord } from "./viagem";

/** Traçado pelas ruas (`GET /roles/:id/rota`), guardado no aparelho para o modo offline. */
const chave = (roleId: string) => `rolemoto.rota.${roleId}`;

type Guardada = { hash: string; pontos: Coord[] };

export const lerRotaGuardada = (roleId: string, pontos: Coord[]): Coord[] | null => {
  try {
    const bruto = localStorage.getItem(chave(roleId));
    if (!bruto) return null;
    const guardada = JSON.parse(bruto) as Guardada;
    if (guardada.hash !== hashPontosViagem(pontos) || !Array.isArray(guardada.pontos)) return null;
    return guardada.pontos.length >= 2 ? guardada.pontos : null;
  } catch {
    return null;
  }
};

/** `null` = sem rota (rede, chave, falha): quem chama mantém a linha reta. */
export const buscarRota = async (roleId: string, pontos: Coord[]): Promise<Coord[] | null> => {
  try {
    const resposta = await api<{ hash: string; pontos: Coord[] }>(
      `/roles/${encodeURIComponent(roleId)}/rota`,
    );
    if (!Array.isArray(resposta.pontos) || resposta.pontos.length < 2) return null;
    try {
      localStorage.setItem(
        chave(roleId),
        JSON.stringify({ hash: hashPontosViagem(pontos), pontos: resposta.pontos }),
      );
    } catch {
      /* storage cheio: segue sem guardar */
    }
    return resposta.pontos;
  } catch {
    return null;
  }
};
