import { api } from "@/lib/api";
import type { RoleAoVivoPerto, StatusRole } from "@/types/role";

/** SPEC 076 CR8 — `GET /meus-roles/em-andamento`. */
export type RoleEmAndamento = {
  id: string;
  titulo: string;
  status: StatusRole;
  saida: string;
  souLider: boolean;
  localizacaoAoVivo: boolean;
  compartilhando: boolean;
  nCompartilhando: number;
  sosAbertos: number;
  /** O líder vale como consentido; o piloto, pelo que gravou ao entrar. */
  consentiu: boolean;
  agora: string;
};

const base = (roleId: string) => `/roles/${encodeURIComponent(roleId)}`;

export const roleAoVivoService = {
  emAndamento: () =>
    api<{ role: RoleEmAndamento | null }>("/meus-roles/em-andamento"),

  /** Rolês abertos ao vivo a até 100 km — banner global. */
  aoVivoPerto: (lat: number, lng: number) =>
    api<{ roles: RoleAoVivoPerto[] }>(
      `/roles/ao-vivo-perto?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`,
    ),

  /** SPEC 076 CR5 — só o líder. */
  iniciar: (roleId: string) =>
    api<{ id: string; status: StatusRole; iniciadoEm: string }>(
      `${base(roleId)}/iniciar`,
      { method: "POST" },
    ),

  /** SPEC 076 CR7 — consentimento de compartilhar a localização. */
  consentirLocalizacao: (roleId: string, ativo: boolean) =>
    api<unknown>(`${base(roleId)}/participacao/localizacao`, {
      method: "PUT",
      body: JSON.stringify({ ativo }),
    }),
};
