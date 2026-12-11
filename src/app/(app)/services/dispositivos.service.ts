import { api } from "@/lib/api";
import type { Dispositivo, PlataformaDispositivo } from "@/types/dispositivo";

export type { Dispositivo, PlataformaDispositivo };

export const dispositivosService = {
  registrar: (
    token: string,
    plataforma: PlataformaDispositivo = "web",
    sirene?: boolean,
    sireneNativa?: boolean,
  ) =>
    api<Dispositivo>("/dispositivos", {
      method: "POST",
      body: JSON.stringify({
        token,
        plataforma,
        ...(sirene === undefined ? {} : { sirene }),
        ...(sireneNativa === undefined ? {} : { sireneNativa }),
      }),
    }),

  remover: (token: string) =>
    api<void>("/dispositivos", {
      method: "DELETE",
      body: JSON.stringify({ token }),
    }),
};
