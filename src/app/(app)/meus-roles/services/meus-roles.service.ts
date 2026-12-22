import { api } from "@/lib/api";
import type {
  CupomAbertoItem,
  CupomDisponivelItem,
  CupomUsadoItem,
  PeriodoCupons,
} from "@/types/oferta-local";
import type {
  MeusEventosGaragemPayload,
  MeusLocaisGaragemPayload,
  MeusRolesPayload,
  RecorteLocaisGaragem,
} from "@/types/meus-roles";

export const meusRolesService = {
  listar: () => api<MeusRolesPayload>("/meus-roles"),
  listarEventos: () =>
    api<MeusEventosGaragemPayload>("/meus-roles/eventos"),
  listarLocais: (recorte: RecorteLocaisGaragem = "favoritos") =>
    api<MeusLocaisGaragemPayload>(
      recorte === "visitados"
        ? "/meus-roles/locais?recorte=visitados"
        : "/meus-roles/locais",
    ),
  /** SPEC 091 AP15 — "Já abri": 20 por vez, sem limite de data. */
  cuponsAbertos: (opcoes: { periodo: PeriodoCupons; busca: string; cursor?: string | null }) => {
    const params = new URLSearchParams();
    if (opcoes.periodo !== "tudo") params.set("periodo", opcoes.periodo);
    if (opcoes.busca.trim()) params.set("q", opcoes.busca.trim());
    if (opcoes.cursor) params.set("cursor", opcoes.cursor);
    const qs = params.toString();
    return api<{ itens: CupomAbertoItem[]; proximoCursor: string | null }>(
      qs ? `/meus-roles/cupons/abertos?${qs}` : "/meus-roles/cupons/abertos",
    );
  },
  cuponsUsados: () => api<{ itens: CupomUsadoItem[] }>("/meus-roles/cupons/usados"),
  cuponsDisponiveis: (posicao: { lat: number; lng: number } | null) =>
    api<{ itens: CupomDisponivelItem[] }>(
      posicao
        ? `/meus-roles/cupons/disponiveis?lat=${posicao.lat}&lng=${posicao.lng}`
        : "/meus-roles/cupons/disponiveis",
    ),
};
