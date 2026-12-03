import { api } from "@/lib/api";
import type {
  CategoriaServico,
  Local,
  LocalDetalhe,
  LocalPublicacao,
  ServicoItem,
} from "@/types/local";

export type FiltroServicos = {
  categoria: CategoriaServico | null;
  q: string;
  ponto: { lat: number; lng: number } | null;
  raioKm?: 25 | 50 | 100 | null;
};

const porId = (id: string) => `/servicos/${encodeURIComponent(id)}`;

/** SPEC 075. Ofertas, cupom, balcão, dono e avaliação seguem em `/locais/:id/...`. */
export const servicosService = {
  listar: (filtro: FiltroServicos) => {
    const params = new URLSearchParams();
    if (filtro.categoria) params.set("categoria", filtro.categoria);
    if (filtro.q.trim()) params.set("q", filtro.q.trim());
    if (filtro.ponto) {
      params.set("lat", String(filtro.ponto.lat));
      params.set("lng", String(filtro.ponto.lng));
      if (filtro.raioKm) params.set("raioKm", String(filtro.raioKm));
    }
    const qs = params.toString();
    return api<ServicoItem[]>(qs ? `/servicos?${qs}` : "/servicos");
  },

  buscar: (id: string) => api<LocalDetalhe>(porId(id)),

  criar: (dados: LocalPublicacao) =>
    api<Local>("/servicos", { method: "POST", body: JSON.stringify(dados) }),

  atualizar: (id: string, dados: LocalPublicacao) =>
    api<Local>(porId(id), { method: "PUT", body: JSON.stringify(dados) }),

  excluir: (id: string) => api<void>(porId(id), { method: "DELETE" }),
};
