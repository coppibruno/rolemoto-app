"use client";

import { useEffect, useState } from "react";
import type { Categoria } from "@/types/marketplace";
import { marketplaceService } from "../services/marketplace.service";

let cache: Categoria[] | null = null;

/** Árvore de categorias (fixa no servidor; uma busca por sessão). */
export const useCategorias = (habilitado = true) => {
  const [categorias, setCategorias] = useState<Categoria[]>(cache ?? []);
  useEffect(() => {
    if (!habilitado || cache) return;
    let vivo = true;
    marketplaceService
      .categorias()
      .then((r) => {
        cache = r.categorias;
        if (vivo) setCategorias(r.categorias);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [habilitado]);
  return categorias;
};

export const nomeCategoria = (categorias: Categoria[], id: string, sub?: string): string => {
  const c = categorias.find((x) => x.id === id);
  if (!c) return "";
  const s = sub ? c.subcategorias.find((x) => x.id === sub) : undefined;
  return s ? `${c.nome} · ${s.nome}` : c.nome;
};
