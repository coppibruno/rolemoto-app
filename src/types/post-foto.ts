import type { BrasaoMotoclube } from "./motoclube";
export type TipoMarcaPost = "local" | "evento" | "motoclube";

export type MarcaPost = {
  tipo: TipoMarcaPost;
  id: string;
  nome: string;
};

export type AutorPost = {
  uid: string;
  apelido: string;
  fotoUrl: string;
  /** SPEC 078 — brasão no feed e stories (não vem em comentários). */
  motoclube?: BrasaoMotoclube | null;
};

export type ItemGradePost = {
  id: string;
  fotoUrl: string;
  /** Quantidade de imagens (> 1 = carrossel). */
  totalFotos?: number;
  createdAt: string;
};

export type DetalhePost = {
  id: string;
  fotoUrl: string;
  /** Carrossel; `fotosUrls[0] === fotoUrl`. */
  fotosUrls?: string[];
  legenda: string;
  marca: MarcaPost | null;
  totalComentarios: number;
  createdAt: string;
  encaminhadoPorMim: boolean;
  /** Curtida de `foto_{postId}`, a mesma do card no Início. */
  curtidoPorMim: boolean;
  totalCurtidas: number;
  autor: AutorPost;
  /** SPEC 078 — foto do clube: curtir, comentar e story só para membros. */
  podeInteragir?: boolean;
  /** Autor ou líder do clube (foto com a marca do clube). */
  podeApagar?: boolean;
};

export type RespostaComentario = {
  /** Comentário raiz da conversa. */
  id: string;
  /** Quem foi respondido. */
  uid: string;
  apelido: string;
};

export type ComentarioPost = {
  id: string;
  texto: string;
  createdAt: string;
  podeApagar: boolean;
  autor: AutorPost;
  /** Respostas antigas da API podem não trazer. */
  curtidoPorMim?: boolean;
  totalCurtidas?: number;
  respostaA?: RespostaComentario | null;
};

export type RespostaCurtidaComentario = {
  curtido: boolean;
  totalCurtidas: number;
};

export type PaginaPost<T> = {
  itens: T[];
  proximoCursor: string | null;
};

export type NovoPost = {
  /** Carrossel na ordem; a primeira é a capa. */
  fotosUrls: string[];
  legenda?: string;
  marca?: { tipo: TipoMarcaPost; id: string } | null;
  encaminharStory?: boolean;
};

export type RespostaNovoPost = {
  post: DetalhePost;
  story: { id: string } | null;
  erroStory: string | null;
};

export const LIMITE_LEGENDA = 500;
/** Imagens por post (carrossel). */
export const LIMITE_FOTOS_POST = 10;

/** Imagens do post; respostas antigas só trazem a `fotoUrl`. */
export const fotosDoPost = (post: { fotoUrl: string; fotosUrls?: string[] }): string[] =>
  post.fotosUrls && post.fotosUrls.length > 0 ? post.fotosUrls : [post.fotoUrl];
export const LIMITE_COMENTARIO = 280;

export const hrefPost = (autorUid: string, postId: string): string =>
  `/perfil/${encodeURIComponent(autorUid)}/fotos/${encodeURIComponent(postId)}`;
