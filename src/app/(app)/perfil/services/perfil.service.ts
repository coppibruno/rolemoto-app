import { api, ApiError } from "@/lib/api";
import type { Usuario, UsuarioEdicao } from "@/types/user";

export const perfilService = {
  buscar: async (): Promise<Usuario | null> => {
    try {
      return await api<Usuario>("/perfil");
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return null;
      }
      throw error;
    }
  },

  atualizar: (dados: UsuarioEdicao) =>
    api<Usuario>("/perfil", {
      method: "PUT",
      body: JSON.stringify(dados),
    }),

  /** SPEC 079 — sirene do SOS (ausente = ligada). */
  definirSosSirene: (sosSirene: boolean) =>
    api<{ sosSirene: boolean }>("/perfil/preferencias", {
      method: "PATCH",
      body: JSON.stringify({ sosSirene }),
    }),

  /** SPEC 084 — push de mensagens do marketplace (ausente = ligado). */
  definirMarketplaceMensagens: (marketplaceMensagens: boolean) =>
    api<{ marketplaceMensagens: boolean }>("/perfil/preferencias", {
      method: "PATCH",
      body: JSON.stringify({ marketplaceMensagens }),
    }),

  excluir: () =>
    api<void>("/perfil", {
      method: "DELETE",
    }),
};
