import { api } from "@/lib/api";
import type { PontoFeed, RaioKm } from "@/app/(app)/feed/types";
import type {
  AlvoPlayer,
  AlvoPostagem,
  AnelStory,
  ListaStories,
  StoryPublica,
  PessoaStory,
} from "@/types/story-local";

const caminho = (alvo: { tipo: AlvoPlayer["tipo"]; id: string }): string => {
  const id = encodeURIComponent(alvo.id);
  if (alvo.tipo === "usuario") return `/usuarios/${id}/stories`;
  return alvo.tipo === "local" ? `/locais/${id}/stories` : `/eventos/${id}/stories`;
};

export const storiesService = {
  listar: async (alvo: AlvoPlayer): Promise<ListaStories> => {
    if (alvo.tipo === "usuario") {
      const dados = await api<{ stories: StoryPublica[] }>(caminho(alvo));
      return {
        album: "perfil",
        localId: null,
        eventoId: null,
        eventoAoVivo: null,
        stories: dados.stories,
      };
    }
    return api<ListaStories>(caminho(alvo));
  },

  postar: (
    alvo: AlvoPostagem,
    body: { fotoUrl: string },
  ) =>
    api<StoryPublica>(caminho(alvo), {
      method: "POST",
      body: JSON.stringify(body),
    }),

  visto: (alvo: AlvoPlayer, storyId: string) =>
    api<void>(`${caminho(alvo)}/visto`, {
      method: "POST",
      body: JSON.stringify({ storyId }),
    }),

  apagar: (alvo: AlvoPlayer, storyId: string) =>
    api<void>(`${caminho(alvo)}/${encodeURIComponent(storyId)}`, {
      method: "DELETE",
    }),

  resumo: (uid: string) =>
    api<{ storiesAtivas: number }>(
      `/usuarios/${encodeURIComponent(uid)}/stories?resumo=1`,
    ),

  postarNoPerfil: (body: {
    fotoUrl: string;
    localId?: string;
    eventoId?: string;
    marcaX?: number;
    marcaY?: number;
    marcaCor?: "neutro" | "branco" | "laranja" | "ciano";
    localizacaoNome?: string;
    localizacaoLat?: number;
    localizacaoLng?: number;
    localizacaoX?: number;
    localizacaoY?: number;
    localizacaoCor?: "neutro" | "branco" | "laranja" | "ciano";
  }) =>
    api<StoryPublica>("/stories", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  /** SPEC 081 — rolê, evento ou telemetria como card ao vivo no story de perfil. */
  compartilhar: (tipo: "role" | "evento" | "telemetria", id: string) =>
    api<{ storyId: string }>("/stories/compartilhar", {
      method: "POST",
      body: JSON.stringify({ tipo, id }),
    }),

  pessoas: () => api<{ pessoas: PessoaStory[] }>("/stories/pessoas"),

  aoVivo: (aba: "locais" | "eventos", ponto: PontoFeed | null, raioKm: RaioKm) => {
    const qs = new URLSearchParams({ aba });
    if (ponto) {
      qs.set("lat", String(ponto.lat));
      qs.set("lng", String(ponto.lng));
      if (raioKm) qs.set("raioKm", String(raioKm));
    }
    return api<{ aneis: AnelStory[] }>(`/stories/ao-vivo?${qs.toString()}`);
  },
};
