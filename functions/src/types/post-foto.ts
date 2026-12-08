export const LIMITE_PAGINA_POSTS = 30;
export const LIMITE_PAGINA_COMENTARIOS = 30;

export type TipoMarcaPost = "local" | "evento" | "motoclube";

export interface MarcaPost {
  tipo: TipoMarcaPost;
  id: string;
}

/** Uma imagem do post. Posts com várias imagens viram carrossel. */
export interface FotoPost {
  fotoUrl: string;
  storagePath: string;
}

export interface PostFoto {
  id: string;
  usuarioId: string;
  /** Capa (= `fotos[0]`), mantida para leitores antigos. */
  fotoUrl: string;
  storagePath: string;
  /** Todas as imagens, na ordem do carrossel. Sempre tem ao menos a capa. */
  fotos: FotoPost[];
  legenda: string;
  marcaTipo: TipoMarcaPost | null;
  marcaId: string | null;
  totalComentarios: number;
  createdAt: string;
}

export type PostFotoCreate = Omit<PostFoto, "id" | "createdAt" | "totalComentarios">;

export interface ComentarioPost extends RespostaDeComentario {
  id: string;
  postId: string;
  usuarioId: string;
  texto: string;
  totalCurtidas: number;
  createdAt: string;
}

/**
 * Resposta a um comentário. `respostaA` é sempre o comentário raiz da conversa
 * (resposta de resposta sobe para a raiz); `respostaAUid` é quem foi respondido.
 */
export interface RespostaDeComentario {
  respostaA: string | null;
  respostaAUid: string | null;
}

export type ComentarioPostCreate = Omit<ComentarioPost, "id" | "createdAt" | "totalCurtidas">;

export interface AutorPost {
  uid: string;
  apelido: string;
  fotoUrl: string;
  /** SPEC 078 — brasão do clube no feed e stories (não em comentários). */
  motoclube?: {slug: string; sigla: string; brasaoUrl: string} | null;
}

export interface ItemGradePost {
  id: string;
  fotoUrl: string;
  /** Quantidade de imagens (> 1 = carrossel). */
  totalFotos: number;
  createdAt: string;
}

export interface DetalhePost {
  id: string;
  fotoUrl: string;
  /** URLs do carrossel, na ordem; `fotosUrls[0] === fotoUrl`. */
  fotosUrls: string[];
  legenda: string;
  marca: {tipo: TipoMarcaPost; id: string; nome: string} | null;
  totalComentarios: number;
  createdAt: string;
  encaminhadoPorMim: boolean;
  /** Curtida de `foto_{postId}`, a mesma do card no Início. */
  curtidoPorMim: boolean;
  totalCurtidas: number;
  autor: AutorPost;
  /** SPEC 078 — foto do clube: curtir, comentar e story só para membros. */
  podeInteragir?: boolean;
  /** Autor, ou o líder do clube quando a foto tem a marca do clube. */
  podeApagar?: boolean;
}

export interface ComentarioPublico {
  id: string;
  texto: string;
  createdAt: string;
  podeApagar: boolean;
  autor: AutorPost;
  curtidoPorMim: boolean;
  totalCurtidas: number;
  /** Raiz da conversa e quem foi respondido; `null` = comentário de primeiro nível. */
  respostaA: {id: string; uid: string; apelido: string} | null;
}

export type Pagina<T> =
  | {ok: true; itens: T[]; proximoCursor: string | null}
  | {ok: false};

export type ResultadoComentar =
  | {tipo: "criado"; comentario: ComentarioPost}
  | {tipo: "post_ausente"};
