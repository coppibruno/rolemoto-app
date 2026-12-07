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
  createdAt: string;
};

export type DetalhePost = {
  id: string;
  fotoUrl: string;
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

export type ComentarioPost = {
  id: string;
  texto: string;
  createdAt: string;
  podeApagar: boolean;
  autor: AutorPost;
};

export type PaginaPost<T> = {
  itens: T[];
  proximoCursor: string | null;
};

export type NovoPost = {
  fotoUrl: string;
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
export const LIMITE_COMENTARIO = 280;

export const hrefPost = (autorUid: string, postId: string): string =>
  `/perfil/${encodeURIComponent(autorUid)}/fotos/${encodeURIComponent(postId)}`;
