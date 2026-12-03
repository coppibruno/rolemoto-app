import { api } from "@/lib/api";
import type { PosicaoComboio, RespostaComboio } from "@/types/comboio";

const base = (roleId: string) => `/roles/${encodeURIComponent(roleId)}/comboio`;

/** SPEC 072 — `/roles/:id/comboio`. */
export const comboioService = {
  buscar: (roleId: string) => api<RespostaComboio>(base(roleId)),

  compartilhar: (roleId: string, ativo: boolean) =>
    api<{ compartilhando: boolean; intervaloEnvioSeg?: number }>(
      `${base(roleId)}/compartilhar`,
      { method: "POST", body: JSON.stringify({ ativo }) },
    ),

  enviarPosicao: (roleId: string, posicao: PosicaoComboio) =>
    api<void>(`${base(roleId)}/posicao`, {
      method: "POST",
      body: JSON.stringify(posicao),
    }),
};
