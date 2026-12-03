import { api } from "@/lib/api";
import type { RoleAoVivo, RoleEncerrado } from "@/types/role";

export const aoVivoService = {
  buscar: (roleId: string) =>
    api<RoleAoVivo>(`/roles/${encodeURIComponent(roleId)}/ao-vivo`),

  iniciar: (roleId: string) =>
    api<{ id: string; status: RoleAoVivo["status"]; iniciadoEm: string }>(
      `/roles/${encodeURIComponent(roleId)}/iniciar`,
      { method: "POST" },
    ),

  encerrar: (roleId: string) =>
    api<RoleEncerrado>(`/roles/${encodeURIComponent(roleId)}/encerrar`, {
      method: "POST",
    }),
};
