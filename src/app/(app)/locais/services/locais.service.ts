import { api } from "@/lib/api";
import type { Local, LocalPublicacao } from "@/types/local";

export type LocalParecido = {
  id: string;
  nome: string;
  endereco: string;
  tipo: "local" | "servico";
  distanciaM: number;
  semDono: boolean;
};

export const locaisService = {
  listar: () => api<Local[]>("/locais"),

  buscarPorId: (id: string) => api<Local>(`/locais/${encodeURIComponent(id)}`),

  criar: (dados: LocalPublicacao) =>
    api<Local>("/locais", {
      method: "POST",
      body: JSON.stringify(dados),
    }),

  /** SPEC 091 AP7 — dono ou admin editam. */
  atualizar: (id: string, dados: LocalPublicacao) =>
    api<Local>(`/locais/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(dados),
    }),

  /** SPEC 091 AP6 — locais parecidos num raio de 300 m, para o alerta de duplicado. */
  duplicados: (lat: number, lng: number, tipo: "local" | "servico") =>
    api<{ itens: LocalParecido[] }>(`/locais/duplicados?lat=${lat}&lng=${lng}&tipo=${tipo}`),
};
