import { api } from "@/lib/api";
import type { Usuario } from "@/types/user";

/** SPEC 080 — conta existente pede para virar organizador (ou pede de novo). */
export const organizadorService = {
  pedir: (dados: { empresa: string; instagram: string; fotografo?: boolean }) =>
    api<Usuario>("/perfil/organizador", {
      method: "POST",
      body: JSON.stringify(dados),
    }),
};
