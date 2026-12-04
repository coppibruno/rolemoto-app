"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import type { ConquistaMinha, TipoConquista } from "@/types/conquista";
import { rankingService } from "../services/ranking.service";

export type FiltroRanking = "todos" | TipoConquista;

export type PontoRanking = ConquistaMinha & { tipo: TipoConquista; feito: boolean };

const CHAVE_FILTRO = "rolemoto.ranking.filtro";

const porNome = (itens: PontoRanking[]) =>
  [...itens].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));

const lerFiltro = (): FiltroRanking => {
  try {
    const valor = sessionStorage.getItem(CHAVE_FILTRO);
    return valor === "pino" || valor === "trecho" ? valor : "todos";
  } catch {
    return "todos";
  }
};

/** Junta o que o piloto já fez com o catálogo ativo: o resto aparece como "para fazer". */
const juntar = (minhas: ConquistaMinha[], catalogo: ConquistaMinha[]): PontoRanking[] => {
  const feitos = new Set(minhas.map((m) => m.id));
  const porId = new Map<string, PontoRanking>();
  for (const item of [...catalogo, ...minhas]) {
    porId.set(item.id, { ...item, tipo: item.tipo ?? "pino", feito: feitos.has(item.id) });
  }
  return porNome([...porId.values()]);
};

export const usePinosRanking = () => {
  const { usuario } = useAuth();
  const admin = usuario?.admin === true;
  const [pinos, setPinos] = useState<PontoRanking[]>([]);
  const [filtro, setFiltroEstado] = useState<FiltroRanking>("todos");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    setFiltroEstado(lerFiltro());
  }, []);

  const setFiltro = (valor: FiltroRanking) => {
    setFiltroEstado(valor);
    try {
      sessionStorage.setItem(CHAVE_FILTRO, valor);
    } catch {
      /* sem storage: o filtro vale só nesta tela */
    }
  };

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [minhas, catalogo] = await Promise.all([
        rankingService.listarMeusPinos(),
        (admin ? rankingService.listarTodosPinos() : rankingService.listarCatalogo()).catch(
          () => [] as ConquistaMinha[],
        ),
      ]);
      setPinos(juntar(minhas, catalogo));
    } catch {
      setErro("Não deu para carregar os pontos.");
    } finally {
      setCarregando(false);
    }
  }, [admin]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const visiveis = filtro === "todos" ? pinos : pinos.filter((p) => p.tipo === filtro);

  return {
    pinos: visiveis,
    total: pinos.length,
    filtro,
    setFiltro,
    admin,
    carregando,
    erro,
    recarregar: carregar,
  };
};
