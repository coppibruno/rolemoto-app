"use client";

import { useMemo } from "react";
import {
  type FonteComentarios,
  useConversaComentarios,
} from "@/components/comentarios/useConversaComentarios";
import { inicioService } from "../services/inicio.service";

export const useComentariosAtividade = (
  atividadeId: string | null,
  onMudarTotal?: (delta: number) => void,
) => {
  const fonte = useMemo<FonteComentarios | null>(
    () =>
      atividadeId
        ? {
            listar: (cursor) => inicioService.comentarios(atividadeId, cursor),
            comentar: (texto, respostaA) => inicioService.comentar(atividadeId, texto, respostaA),
            apagar: (id) => inicioService.apagarComentario(atividadeId, id),
            curtir: (id, curtir) => inicioService.curtirComentario(atividadeId, id, curtir),
          }
        : null,
    [atividadeId],
  );
  return useConversaComentarios(fonte, { onMudarTotal });
};
