import type {
  CategoriaCatalogo,
  FacilidadeLocal,
  HorarioDiaLocal,
  TipoLocal,
} from "./local";

export type LocalPublico = {
  id: string;
  nome: string;
  endereco: string;
  /** SPEC 075: serviço redireciona para `/servicos/[id]`. Ausente = local. */
  tipo?: TipoLocal;
  categoria: CategoriaCatalogo;
  facilidades: FacilidadeLocal[];
  aberto24h: boolean;
  horarios: HorarioDiaLocal[];
  fotoFachadaUrl: string;
  fotoAtribuicao?: string;
  notaMedia: number;
  totalAvaliacoes: number;
  recomendacoesComboio: number;
};
