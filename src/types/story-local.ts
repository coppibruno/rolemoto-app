export type AlbumStory = "local" | "evento" | "perfil";

export type CorSelo = "neutro" | "branco" | "laranja" | "ciano";

export type LocalizacaoStory = {
  nome: string;
  lat: number;
  lng: number;
  x: number | null;
  y: number | null;
  cor: CorSelo;
};

export type PessoaStory = {
  uid: string;
  apelido: string;
  fotoUrl: string;
  contagem: number;
  naoVisto: boolean;
  propria: boolean;
};

export type MencaoStory = {
  tipo: "local" | "evento";
  id: string;
  nome: string;
};

export type AutorStory = {
  uid: string;
  apelido: string;
  fotoUrl: string;
};

/** SPEC 081 — card ao vivo de rolê, evento ou telemetria no story. */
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

export type StoryPublica = {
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
  publicacao: { id: string; autorUid: string } | null;
  conteudo: ConteudoStory | null;
};

/** Rótulo e rota do botão de destino do card (Q8). */
export const destinoConteudoStory = (
  conteudo: ConteudoStory,
): { rotulo: string; href: string } => {
  const id = encodeURIComponent(conteudo.id);
  if (conteudo.tipo === "role") return { rotulo: "Ver rolê", href: `/roles/${id}` };
  if (conteudo.tipo === "evento") return { rotulo: "Ver evento", href: `/eventos/${id}` };
  return { rotulo: "Ver traçado", href: `/telemetria/${id}` };
};

export type EventoAoVivoResumo = {
  id: string;
  titulo: string;
};

export type ListaStories = {
  album: AlbumStory;
  localId: string | null;
  eventoId: string | null;
  eventoAoVivo: EventoAoVivoResumo | null;
  stories: StoryPublica[];
};

export type AnelStory = {
  album: AlbumStory;
  localId: string | null;
  eventoId: string | null;
  nome: string;
  fotoUrl: string;
  contagem: number;
  naoVisto: boolean;
  eventoAoVivo: EventoAoVivoResumo | null;
};

export type AlvoPlayer = {
  tipo: "local" | "evento" | "usuario";
  id: string;
};

export type AlvoPostagem =
  | { tipo: "local"; id: string }
  | { tipo: "evento"; id: string; localId: string | null };

export const alvoDoAnel = (anel: AnelStory): AlvoPlayer => {
  if (anel.album === "local" && anel.localId) {
    return { tipo: "local", id: anel.localId };
  }
  return { tipo: "evento", id: anel.eventoId ?? "" };
};

export const destinoUpload = (
  alvo: AlvoPostagem,
): { album: AlbumStory; id: string } => {
  if (alvo.tipo === "local") return { album: "local", id: alvo.id };
  if (alvo.localId) return { album: "local", id: alvo.localId };
  return { album: "evento", id: alvo.id };
};

export const alvoDaStory = (story: {
  album: AlbumStory;
  localId: string | null;
  eventoId: string | null;
  autor: { uid: string };
}): AlvoPlayer | null => {
  if (story.album === "local" && story.localId) {
    return { tipo: "local", id: story.localId };
  }
  if (story.album === "evento" && story.eventoId) {
    return { tipo: "evento", id: story.eventoId };
  }
  if (story.album === "perfil") return { tipo: "usuario", id: story.autor.uid };
  return null;
};
