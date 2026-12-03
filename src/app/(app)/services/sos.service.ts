import { api } from "@/lib/api";
import type {
  EnviarSosBody,
  ListaSosRole,
  RespostaEnviarSos,
  SosItem,
} from "@/types/sos";

/** SPEC 073 — SOS no rolê. */
export const sosService = {
  listar: (roleId: string) =>
    api<ListaSosRole>(`/roles/${encodeURIComponent(roleId)}/sos`),

  enviar: (roleId: string, body: EnviarSosBody) =>
    api<RespostaEnviarSos>(`/roles/${encodeURIComponent(roleId)}/sos`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  buscar: (sosId: string) => api<SosItem>(`/sos/${encodeURIComponent(sosId)}`),

  indo: (sosId: string) =>
    api<{ sos: SosItem; criada: boolean }>(`/sos/${encodeURIComponent(sosId)}/indo`, {
      method: "POST",
    }),

  resolver: (sosId: string) =>
    api<{ sos: SosItem; mudou: boolean }>(`/sos/${encodeURIComponent(sosId)}/resolver`, {
      method: "POST",
    }),
};
