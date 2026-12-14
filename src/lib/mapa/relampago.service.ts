import { api, ApiError } from "@/lib/api";
import { auth, functionsApiUrl } from "@/lib/firebase";
import type { RaioMapaKm, RelampagoMapa } from "./tipos";

export type BodyCriarRelampago = {
  lat: number;
  lng: number;
  accuracy: number;
  frase: string;
  descricao: string;
  marcados: string[];
};

const json = (corpo: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(corpo) });

/** SPEC 083 — rolê relâmpago. */
export const relampagoService = {
  listar: (p: { lat: number; lng: number; raioKm: RaioMapaKm }) =>
    api<{ relampagos: RelampagoMapa[] }>(
      `/relampagos?lat=${p.lat}&lng=${p.lng}&raioKm=${p.raioKm}`,
    ).then((r) => r.relampagos),

  criar: (corpo: BodyCriarRelampago) =>
    api<{ relampago: RelampagoMapa }>("/relampagos", json(corpo)).then((r) => r.relampago),

  /** Corpo binário (JPEG/WebP), até ~1,5 MB. */
  enviarFoto: async (id: string, arquivo: Blob): Promise<string> => {
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch(`${functionsApiUrl}/relampagos/${encodeURIComponent(id)}/foto`, {
      method: "POST",
      headers: {
        "Content-Type": arquivo.type === "image/webp" ? "image/webp" : "image/jpeg",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: arquivo,
    });
    const dados = (await res.json().catch(() => ({}))) as { fotoUrl?: string; erro?: string };
    if (!res.ok) throw new ApiError(res.status, dados.erro ?? "Não foi possível enviar a foto");
    return dados.fotoUrl ?? "";
  },

  reagir: (id: string, tipo: "indo" | "cheguei", pos?: { lat: number; lng: number; accuracy: number }) =>
    api<{ tipo: string }>(`/relampagos/${encodeURIComponent(id)}/reacao`, json({ tipo, ...pos })),

  removerReacao: (id: string) =>
    api<void>(`/relampagos/${encodeURIComponent(id)}/reacao`, { method: "DELETE" }),

  renovar: (id: string) =>
    api<{ expiraEm: string }>(`/relampagos/${encodeURIComponent(id)}/renovar`, { method: "POST" }),

  encerrar: (id: string) =>
    api<void>(`/relampagos/${encodeURIComponent(id)}/encerrar`, { method: "POST" }),

  sairDaMarcacao: (id: string) =>
    api<void>(`/relampagos/${encodeURIComponent(id)}/marcacao`, { method: "DELETE" }),

  posicao: (lat: number, lng: number) =>
    api<void>("/relampagos/posicao", json({ lat, lng })),

  aviso: () => api<{ ativo: boolean }>("/relampagos/aviso"),
  definirAviso: (ativo: boolean) =>
    api<{ ativo: boolean }>("/relampagos/aviso", { method: "PUT", body: JSON.stringify({ ativo }) }),
};
