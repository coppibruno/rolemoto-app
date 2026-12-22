import { api } from "@/lib/api";

export type Liberacao = {
  ativo: boolean;
  liberadoPor: string;
  liberadoEm: string;
  ate?: string | null;
};

export type LiberacoesAdmin = {
  pessoas: { uid: string; nome: string; apelido: string; empresa: string; plano: Liberacao | null; vigente: boolean }[];
  negocios: { id: string; nome: string; tipo: "local" | "servico"; plano: Liberacao; vigente: boolean }[];
};

/** SPEC 091 Q27 / SPEC 092 AM15 — painel completo liberado à mão pelo admin. */
export const liberacaoService = {
  pedir: (alvo: { tipo: "pessoa" } | { tipo: "negocio"; id: string }) =>
    api<{ ok: boolean }>("/liberacoes/pedido", { method: "POST", body: JSON.stringify(alvo) }),

  listar: () => api<LiberacoesAdmin>("/admin/liberacoes"),

  definirPessoa: (uid: string, dados: { ativo: boolean; ate?: string | null }) =>
    api<{ plano: Liberacao }>(`/admin/liberacoes/pessoa/${encodeURIComponent(uid)}`, {
      method: "PUT",
      body: JSON.stringify(dados),
    }),

  definirNegocio: (id: string, dados: { ativo: boolean; ate?: string | null }) =>
    api<{ plano: Liberacao }>(`/admin/liberacoes/negocio/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(dados),
    }),
};
