import { api } from "@/lib/api";
import type { PermissaoOrganizador } from "@/types/organizador";
import type { Usuario } from "@/types/user";

/** SPEC 080/091 — conta existente pede para publicar no app (ou pede mais permissões). */
export const organizadorService = {
  pedir: (dados: {
    empresa: string;
    instagram: string;
    instagramPublico: boolean;
    permissoes: PermissaoOrganizador[];
  }) =>
    api<Usuario>("/perfil/organizador", {
      method: "POST",
      body: JSON.stringify(dados),
    }),
};
