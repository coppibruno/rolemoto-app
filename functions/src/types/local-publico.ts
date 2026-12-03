import type {
  CategoriaCatalogo,
  FacilidadeLocal,
  HorarioDiaLocal,
  TipoLocal,
} from "./local";

/** DTO sanitizado do convite — sem lat/lng, sem link do Maps, sem criador. */
export type LocalPublico = {
  id: string;
  nome: string;
  endereco: string;
  /** SPEC 075: `/l/[id]` de serviço redireciona para `/servicos/[id]`. */
  tipo: TipoLocal;
  categoria: CategoriaCatalogo;
  facilidades: FacilidadeLocal[];
  aberto24h: boolean;
  horarios: HorarioDiaLocal[];
  fotoFachadaUrl: string;
  fotoAtribuicao: string;
  notaMedia: number;
  totalAvaliacoes: number;
  recomendacoesComboio: number;
};
