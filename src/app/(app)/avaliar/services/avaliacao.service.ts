import { ApiError, api } from "@/lib/api";
import type { Evento } from "@/types/evento";
import type { Local } from "@/types/local";
import type {
  AvaliacaoCreate,
  AvaliacaoExperiencia,
  TipoAlvoAvaliacao,
} from "@/types/avaliacao-experiencia";

const base = (tipo: TipoAlvoAvaliacao, id: string) =>
  tipo === "local" ? `/locais/${id}` : `/eventos/${id}`;

type AlvoLocal = Local & { avaliado?: boolean };

/** Serviço (SPEC 075) dá 404 em `/locais/:id`; a avaliação segue por `/locais/:id/avaliacoes`. */
const buscarLocalOuServico = async (id: string): Promise<AlvoLocal> => {
  try {
    return await api<AlvoLocal>(`/locais/${id}`);
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 404) {
      return api<AlvoLocal>(`/servicos/${id}`);
    }
    throw erro;
  }
};

export const avaliacaoService = {
  buscarAlvo: (tipo: TipoAlvoAvaliacao, id: string) =>
    tipo === "local"
      ? buscarLocalOuServico(id)
      : api<Evento & { avaliado?: boolean; inscrito?: boolean }>(
          `/eventos/${id}`,
        ),

  buscarMinha: async (
    tipo: TipoAlvoAvaliacao,
    id: string,
  ): Promise<AvaliacaoExperiencia | null> => {
    try {
      return await api<AvaliacaoExperiencia>(`${base(tipo, id)}/avaliacao`);
    } catch (erro) {
      if (erro instanceof ApiError && erro.status === 404) {
        return null;
      }
      throw erro;
    }
  },

  listar: (tipo: TipoAlvoAvaliacao, id: string) =>
    api<AvaliacaoExperiencia[]>(`${base(tipo, id)}/avaliacoes`),

  publicar: (
    tipo: TipoAlvoAvaliacao,
    id: string,
    dados: AvaliacaoCreate,
  ) =>
    api<AvaliacaoExperiencia>(`${base(tipo, id)}/avaliacoes`, {
      method: "POST",
      body: JSON.stringify(dados),
    }),

  atualizar: (
    tipo: TipoAlvoAvaliacao,
    id: string,
    dados: AvaliacaoCreate,
  ) =>
    api<AvaliacaoExperiencia>(`${base(tipo, id)}/avaliacao`, {
      method: "PATCH",
      body: JSON.stringify(dados),
    }),
};
