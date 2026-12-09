import { api } from "@/lib/api";
import type {
  DecisaoOrganizador,
  ItemOrganizadorAdmin,
  StatusOrganizador,
} from "@/types/organizador";

/** SPEC 080 — `/admin/organizadores` (só admin). */
export const organizadoresAdminService = {
  listar: (status: StatusOrganizador) =>
    api<{ itens: ItemOrganizadorAdmin[] }>(`/admin/organizadores?status=${status}`),

  contagem: () => api<{ pendentes: number }>("/admin/organizadores/contagem"),

  decidir: (uid: string, decisao: DecisaoOrganizador) =>
    api<ItemOrganizadorAdmin>(`/admin/organizadores/${encodeURIComponent(uid)}`, {
      method: "PUT",
      body: JSON.stringify(decisao),
    }),
};
