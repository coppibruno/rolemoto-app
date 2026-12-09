export type AlbumStory = "local" | "evento" | "perfil";

export type AlbumVisto = AlbumStory | "pessoa";

export type CorSelo = "neutro" | "branco" | "laranja" | "ciano";

export interface LocalizacaoStory {
  nome: string;
  lat: number;
  lng: number;
  x: number | null;
  y: number | null;
  cor: CorSelo;
}

export interface MencaoStory {
  tipo: "local" | "evento";
  id: string;
  nome: string;
}

export interface AutorStory {
  uid: string;
  apelido: string;
  fotoUrl: string;
}

export interface StoryLocal {
  id: string;
  usuarioId: string;
  album: AlbumStory;
  localId: string | null;
  eventoId: string | null;
  fotoUrl: string;
  storagePath: string;
  marcaX: number | null;
  marcaY: number | null;
  marcaCor: CorSelo | null;
  localizacaoNome: string | null;
  localizacaoLat: number | null;
  localizacaoLng: number | null;
  localizacaoX: number | null;
  localizacaoY: number | null;
  localizacaoCor: CorSelo | null;
  postId: string | null;
  marcaTipo: "local" | "evento" | null;
  marcaId: string | null;
  /** SPEC 081 — card ao vivo de rolê, evento ou telemetria. Foto fica `null`. */
  conteudo: ConteudoStoryRef | null;
  createdAt: string;
  expiresAt: string;
}

export type TipoConteudoStory = "role" | "evento" | "telemetria";

export interface ConteudoStoryRef {
  tipo: TipoConteudoStory;
  id: string;
}

type CamposPost = "postId" | "marcaTipo" | "marcaId" | "conteudo";

export type StoryLocalCreate =
  Omit<StoryLocal, "id" | "createdAt" | "expiresAt" | CamposPost> &
  Partial<Pick<StoryLocal, CamposPost>>;

export type ConteudoStory =
  | {
    tipo: "role";
    id: string;
    titulo: string;
    fotoCapaUrl: string;
    dataHora: string;
    saidaNome: string | null;
    destinoNome: string;
    saidaOculta: boolean;
    encerrado: boolean;
  }
  | {
    tipo: "evento";
    id: string;
    titulo: string;
    fotoCapaUrl: string;
    dataHora: string | null;
    localNome: string;
    encerrado: boolean;
  }
  | {
    tipo: "telemetria";
    id: string;
    titulo: string;
    tracadoResumo: string;
    distanciaKm: number;
    tempoMovimentoSegundos: number;
    velocidadeMediaKmh: number;
  };

export type ResultadoEncaminhar =
  | {tipo: "criada"; storyId: string}
  | {tipo: "existente"; storyId: string}
  | {tipo: "teto"};

export interface PublicacaoStory {
  id: string;
  autorUid: string;
}

export interface StoryPublica {
  id: string;
  album: AlbumStory;
  localId: string | null;
  eventoId: string | null;
  fotoUrl: string;
  createdAt: string;
  expiresAt: string;
  marcaX: number | null;
  marcaY: number | null;
  marcaCor: CorSelo;
  autor: AutorStory;
  mencao: MencaoStory | null;
  localizacao: LocalizacaoStory | null;
  publicacao: PublicacaoStory | null;
  conteudo: ConteudoStory | null;
}

export interface StoryVisto {
  id: string;
  usuarioId: string;
  album: AlbumVisto;
  localId: string | null;
  eventoId: string | null;
  vistoAte: string;
  updatedAt: string;
}

export type StoryVistoGravacao = Omit<StoryVisto, "updatedAt">;

export interface EventoAoVivoResumo {
  id: string;
  titulo: string;
}

export interface ListaStories {
  album: AlbumStory;
  localId: string | null;
  eventoId: string | null;
  eventoAoVivo: EventoAoVivoResumo | null;
  stories: StoryPublica[];
}

export interface PessoaStory {
  uid: string;
  apelido: string;
  fotoUrl: string;
  contagem: number;
  naoVisto: boolean;
  propria: boolean;
}

export interface AnelStory {
  album: AlbumStory;
  localId: string | null;
  eventoId: string | null;
  nome: string;
  fotoUrl: string;
  contagem: number;
  naoVisto: boolean;
  eventoAoVivo: EventoAoVivoResumo | null;
}
