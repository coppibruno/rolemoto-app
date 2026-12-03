import type {CategoriaCatalogo, HorarioDiaLocal, TipoLocal} from "./local";

export type StatusSugestaoLocal = "pendente" | "aprovada" | "recusada";

export interface SugestaoLocal {
  id: string;
  placeId: string;
  nome: string;
  endereco: string;
  lat: number;
  lng: number;
  /** SPEC 075. Sem o campo: `servico` se a categoria for de serviço, senão `local`. */
  tipo: TipoLocal;
  categoriaSugerida: CategoriaCatalogo;
  nota: number;
  motivos: string[];
  sementeId: string;
  sementeNome: string;
  distanciaSementeKm: number;
  linkMaps: string;
  aberto24h: boolean;
  horarios: HorarioDiaLocal[];
  horarioCompleto: boolean;
  fotoFachadaUrl: string;
  fotoRecurso: string;
  fotoAtribuicao: string;
  fotoIndisponivel: boolean;
  status: StatusSugestaoLocal;
  localId: string | null;
  /** Uid de quem sugeriu pelo app (`POST /servicos/sugestoes`). `null` na busca do Places. */
  sugeridoPor: string | null;
  /** Texto livre de quem sugeriu. Vazio na busca do Places. */
  observacao: string;
  createdAt: string;
  updatedAt: string;
}

export type FotoSugestaoGravada = {
  fotoFachadaUrl: string;
  fotoRecurso: string;
  fotoAtribuicao: string;
  fotoIndisponivel: boolean;
};

export type SugestaoLocalNova = Omit<
  SugestaoLocal,
  "status" | "localId" | "createdAt" | "updatedAt" | "tipo" | "sugeridoPor" | "observacao"
>;

/** Sugestão de serviço feita por um piloto (SPEC 075 SV4). */
export type SugestaoServicoNova = {
  nome: string;
  endereco: string;
  lat: number;
  lng: number;
  categoriaSugerida: CategoriaCatalogo;
  linkMaps: string;
  observacao: string;
  sugeridoPor: string;
};
