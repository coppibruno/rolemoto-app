import { api } from "@/lib/api";
import type { ItemFoto } from "@/app/(app)/feed/services/fotos.service";

/** SPEC 091 AP14 — álbuns de um fotógrafo e contador de aberturas (só o autor). */
export const albunsPerfilService = {
  doAutor: (uid: string) =>
    api<{ itens: ItemFoto[] }>(`/albuns/autor/${encodeURIComponent(uid)}`),
  minhasAberturas: () => api<{ semana: number; albuns: number }>("/albuns/minhas-aberturas"),
};
