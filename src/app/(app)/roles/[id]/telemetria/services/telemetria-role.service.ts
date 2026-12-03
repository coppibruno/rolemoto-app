import { api } from "@/lib/api";
import type { RoleTelemetria } from "@/types/role-telemetria";

/** SPEC 072 — gravações do próprio usuário vinculadas ao rolê. */
export const telemetriaRoleService = {
  listarMinhasDoRole: (roleId: string) =>
    api<RoleTelemetria[]>(`/telemetria?roleId=${encodeURIComponent(roleId)}`),
};
