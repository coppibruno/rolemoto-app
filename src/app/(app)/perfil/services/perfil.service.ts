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

  /** SPEC 092 AM16 — push de álbum de fotos dos meus eventos (ausente = ligado). */
  definirFotosEventos: (fotosEventos: boolean) =>
    api<{ fotosEventos: boolean }>("/perfil/preferencias", {
      method: "PATCH",
      body: JSON.stringify({ fotosEventos }),
    }),

  /** Ranking público: aparecer nas listas de km, países e cidades (ausente = ligado). */
  definirAparecerNosRankings: (aparecerNosRankings: boolean) =>
    api<{ aparecerNosRankings: boolean }>("/perfil/preferencias", {
      method: "PATCH",
      body: JSON.stringify({ aparecerNosRankings }),
    }),

  excluir: () =>
    api<void>("/perfil", {
      method: "DELETE",
    }),
};
