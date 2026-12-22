"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useGradeFotos } from "@/app/(app)/perfil/hooks/useGradeFotos";

/** Foto mais antiga que isso (link direto) abre sozinha, sem baixar a grade inteira. */
const TETO_BUSCA = 300;

/**
 * Fotos do perfil na ordem da grade, em volta da que foi aberta. A aberta aparece na hora;
 * as vizinhas entram quando a grade chega na página em que ela está.
 */
export const useSequenciaFotos = (autorUid: string, postId: string) => {
  const { itens, cursor, carregando, carregandoMais, erro, carregarMais, recarregar } =
    useGradeFotos(autorUid);
  const [removidas, setRemovidas] = useState<ReadonlySet<string>>(new Set());

  const completa = itens.some((item) => item.id === postId);
  const buscando =
    !completa && !erro && Boolean(cursor) && itens.length < TETO_BUSCA;

  useEffect(() => {
    if (buscando && !carregandoMais) void carregarMais();
  }, [buscando, carregandoMais, carregarMais]);

  const ids = useMemo(
    () => (completa ? itens.map((item) => item.id) : [postId]).filter((id) => !removidas.has(id)),
    [completa, itens, postId, removidas],
  );

  const remover = useCallback((id: string) => {
    setRemovidas((atual) => new Set(atual).add(id));
  }, []);

  return {
    ids,
    completa,
    erro,
    carregando: carregando || carregandoMais || buscando,
    temMais: completa && Boolean(cursor),
    carregarMais,
    tentarDeNovo: cursor ? carregarMais : recarregar,
    remover,
  };
};
