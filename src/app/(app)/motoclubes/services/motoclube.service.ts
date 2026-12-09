import { api } from "@/lib/api";
import type {
  ConviteMotoclubeItem,
  ConvitePendenteLider,
  Convidavel,
  FiltroMembros,
  ItemGradeFoto,
  MotoclubeAdmin,
  MotoclubeCard,
  MotoclubeUsuario,
  PaginaMembros,
  PaginaMotoclube,
  RoleMotoclubeResumo,
} from "@/types/motoclube";

const base = (slug: string) => `/motoclubes/${encodeURIComponent(slug)}`;

const qs = (params: Record<string, string | number | null | undefined>): string => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
};

/** SPEC 078 — `/motoclubes`, `/motoclube` e `/admin/motoclubes`. */
export const motoclubeService = {
  listar: (busca: string, ponto: { lat: number; lng: number } | null, cursor?: string | null) =>
    api<{ itens: MotoclubeCard[]; proximoCursor: string | null }>(
      `/motoclubes${qs({ busca, lat: ponto?.lat, lng: ponto?.lng, cursor })}`,
    ),

  slugPorId: (id: string) => api<{ slug: string }>(`/motoclubes/id/${encodeURIComponent(id)}`),

  pagina: (slug: string) => api<PaginaMotoclube>(base(slug)),

  membros: (slug: string, busca: string, filtro: FiltroMembros, cursor?: string | null) =>
    api<PaginaMembros>(`${base(slug)}/membros${qs({ busca, filtro, cursor })}`),

  roles: (slug: string, tipo: "proximos" | "realizados") =>
    api<{ itens: RoleMotoclubeResumo[] }>(`${base(slug)}/roles${qs({ tipo })}`),

  fotos: (slug: string, cursor?: string | null) =>
    api<{ itens: ItemGradeFoto[]; proximoCursor: string | null; possoPublicar: boolean }>(
      `${base(slug)}/fotos${qs({ cursor })}`,
    ),

  editar: (slug: string, dados: Record<string, unknown>) =>
    api<{ ok: true; slug: string }>(base(slug), { method: "PATCH", body: JSON.stringify(dados) }),

  convidar: (slug: string, usuarioId: string) =>
    api<ConvitePendenteLider>(`${base(slug)}/convites`, {
      method: "POST",
      body: JSON.stringify({ usuarioId }),
    }),

  convitesPendentes: (slug: string) =>
    api<{ itens: ConvitePendenteLider[] }>(`${base(slug)}/convites`),

  cancelarConvite: (slug: string, id: string) =>
    api<void>(`${base(slug)}/convites/${encodeURIComponent(id)}`, { method: "DELETE" }),

  convidaveis: (slug: string, busca: string) =>
    api<{ itens: Convidavel[] }>(`${base(slug)}/convidaveis${qs({ busca })}`),

  editarCargo: (slug: string, uid: string, cargo: string | null) =>
    api<{ cargo: string | null }>(`${base(slug)}/membros/${encodeURIComponent(uid)}`, {
      method: "PATCH",
      body: JSON.stringify({ cargo }),
    }),

  remover: (slug: string, uid: string) =>
    api<{ arquivado: boolean }>(`${base(slug)}/membros/${encodeURIComponent(uid)}`, {
      method: "DELETE",
    }),

  transferir: (slug: string, usuarioId: string) =>
    api<{ liderId: string }>(`${base(slug)}/lideranca`, {
      method: "POST",
      body: JSON.stringify({ usuarioId }),
    }),

  meu: () => api<{ motoclube: MotoclubeUsuario | null }>("/motoclube"),

  meusConvites: () => api<{ itens: ConviteMotoclubeItem[] }>("/motoclube/convites"),

  responderConvite: (id: string, acao: "aceitar" | "recusar") =>
    api<{ status: string; slug?: string }>(`/motoclube/convites/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ acao }),
    }),

  /** SPEC 080 — organizador com `criarMotoclube` cadastra o clube e vira o líder. */
  criarComoOrganizador: (dados: Record<string, unknown>) =>
    api<{ id: string; slug: string; nome: string; sigla: string }>("/motoclubes", {
      method: "POST",
      body: JSON.stringify(dados),
    }),

  admin: {
    listar: (busca: string, status: string, semLider: boolean) =>
      api<{ itens: MotoclubeAdmin[]; proximoCursor: string | null; totalSemLider: number }>(
        `/admin/motoclubes${qs({ busca, status, semLider: semLider ? "1" : "" })}`,
      ),
    buscar: (id: string) => api<MotoclubeAdmin>(`/admin/motoclubes/${encodeURIComponent(id)}`),
    criar: (dados: Record<string, unknown>) =>
      api<MotoclubeAdmin>("/admin/motoclubes", { method: "POST", body: JSON.stringify(dados) }),
    editar: (id: string, dados: Record<string, unknown>) =>
      api<MotoclubeAdmin>(`/admin/motoclubes/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(dados),
      }),
    arquivar: (id: string) =>
      api<MotoclubeAdmin>(`/admin/motoclubes/${encodeURIComponent(id)}/arquivar`, {
        method: "POST",
      }),
  },
};
