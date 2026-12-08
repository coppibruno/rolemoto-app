"use client";

import { useMemo } from "react";
import {
  type FonteComentarios,
  useConversaComentarios,
} from "@/components/comentarios/useConversaComentarios";
import { postsService } from "@/app/(app)/perfil/services/posts.service";

/** A API devolve do mais novo para o mais antigo; `itens` segue essa ordem. */
export const useComentariosPost = (postId: string, mudarTotal: (delta: number) => void) => {
  const fonte = useMemo<FonteComentarios>(
    () => ({
      listar: (cursor) => postsService.comentarios(postId, cursor),
      comentar: (texto, respostaA) => postsService.comentar(postId, texto, respostaA),
      apagar: (id) => postsService.apagarComentario(postId, id),
      curtir: (id, curtir) => postsService.curtirComentario(postId, id, curtir),
    }),
    [postId],
  );
  return useConversaComentarios(fonte, { onMudarTotal: mudarTotal, confirmarApagar: true });
};
