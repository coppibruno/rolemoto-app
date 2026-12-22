import { api } from "@/lib/api";
import type { EventosOrganizados } from "@/types/evento-organizado";

export const meusEventosService = {
  organizados: () => api<EventosOrganizados>("/meus-roles/eventos-organizados"),
};
