import { api } from "@/lib/api";
import type { RespostaBuscaPilotos } from "@/types/seguir";
import type {
  RelacaoMochilinha,
  VinculoMochilinhaItem,
} from "@/types/vinculo-mochilinha";

type Decisao = "aceitar" | "recusar";

const caminhoVinculo = (id: string) => `/mochilinha/vinculos/${encodeURIComponent(id)}`;

/** SPEC 070 — `/mochilinha/vinculos`. */
export const mochilinhaService = {
  listar: () => api<{ itens: VinculoMochilinhaItem[] }>("/mochilinha/vinculos"),

  pedir: (pilotoId: string, relacao: RelacaoMochilinha) =>
    api<VinculoMochilinhaItem>("/mochilinha/vinculos", {
      method: "POST",
      body: JSON.stringify({ pilotoId, relacao }),
    }),

  decidir: (id: string, acao: Decisao) =>
    api<VinculoMochilinhaItem>(caminhoVinculo(id), {
      method: "PATCH",
      body: JSON.stringify({ acao }),
    }),

  proporRelacao: (id: string, relacao: RelacaoMochilinha) =>
    api<VinculoMochilinhaItem>(`${caminhoVinculo(id)}/relacao`, {
      method: "POST",
      body: JSON.stringify({ relacao }),
    }),

  decidirRelacao: (id: string, acao: Decisao) =>
    api<VinculoMochilinhaItem>(`${caminhoVinculo(id)}/relacao`, {
      method: "PATCH",
      body: JSON.stringify({ acao }),
    }),

  encerrar: (id: string) => api<void>(caminhoVinculo(id), { method: "DELETE" }),

  /** Busca da SPEC 053, só com contas piloto. */
  buscarPilotos: (q: string) =>
    api<RespostaBuscaPilotos>(`/usuarios/busca?q=${encodeURIComponent(q)}&tipo=piloto`),
};
