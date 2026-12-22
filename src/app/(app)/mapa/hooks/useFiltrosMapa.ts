"use client";

import { useCallback, useEffect, useState } from "react";
import {
  JANELA_PADRAO_MAPA_DIAS,
  JANELAS_MAPA_DIAS,
  RAIO_PADRAO_MAPA_KM,
  RAIOS_MAPA_KM,
  TIPOS_MAPA,
  type JanelaMapaDias,
  type RaioMapaKm,
  type TipoMapa,
} from "@/lib/mapa/tipos";

// v2: padrões novos (50 km, 60 dias). Os tipos não ficam salvos: o Mapa sempre abre com todos
// ligados (SPEC 092 AM8), qualquer que seja a aba de origem.
const CHAVE = "rolemoto.mapa.filtros.v2";

export type FiltrosMapa = { raioKm: RaioMapaKm; tipos: TipoMapa[]; dias: JanelaMapaDias };

/** "Todos": a Rota Biker é um modo à parte (sem raio), então não entra. */
export const TIPOS_TODOS: TipoMapa[] = TIPOS_MAPA.filter((t) => t !== "rotabiker");

const PADRAO: FiltrosMapa = {
  raioKm: RAIO_PADRAO_MAPA_KM,
  tipos: TIPOS_TODOS,
  dias: JANELA_PADRAO_MAPA_DIAS,
};

/**
 * Escolher um tipo mostra só ele; tocar no único ligado volta para todos
 * (a Rota Biker, que é um modo à parte, volta também).
 */
export const escolherTipo = (atual: readonly TipoMapa[], tipo: TipoMapa): TipoMapa[] =>
  atual.length === 1 && atual[0] === tipo ? [...TIPOS_TODOS] : [tipo];

const lerRaio = (bruto: unknown): RaioMapaKm | null =>
  RAIOS_MAPA_KM.find((r) => r === Number(bruto)) ?? null;

const lerDias = (bruto: unknown): JanelaMapaDias | null =>
  JANELAS_MAPA_DIAS.find((d) => d === Number(bruto)) ?? null;

/** Lê o que ficou salvo no aparelho (Q22). */
export const lerFiltrosSalvos = (): FiltrosMapa => {
  if (typeof window === "undefined") return PADRAO;
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? "null") as Partial<FiltrosMapa> | null;
    return {
      raioKm: lerRaio(salvo?.raioKm) ?? PADRAO.raioKm,
      tipos: PADRAO.tipos,
      dias: lerDias(salvo?.dias) ?? PADRAO.dias,
    };
  } catch {
    return PADRAO;
  }
};

/**
 * O Mapa abre com todos os tipos ligados, de qualquer aba (SPEC 092 AM8): só o raio
 * vem da URL ("Ver no mapa" do Explorar manda `?raio=50`).
 */
export const filtrosDaUrl = (
  base: FiltrosMapa,
  params: { tipos?: string | null; raio?: string | null },
): FiltrosMapa => ({
  raioKm: lerRaio(params.raio) ?? base.raioKm,
  tipos: base.tipos,
  dias: base.dias,
});

export const useFiltrosMapa = (params: { tipos?: string | null; raio?: string | null }) => {
  const [filtros, setFiltros] = useState<FiltrosMapa>(PADRAO);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    setFiltros(filtrosDaUrl(lerFiltrosSalvos(), params));
    setPronto(true);
    // Só na montagem: depois, quem manda são os chips.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const salvar = (novo: FiltrosMapa) => {
    try {
      // Só raio e período persistem.
      localStorage.setItem(CHAVE, JSON.stringify({ raioKm: novo.raioKm, dias: novo.dias }));
    } catch {
      /* sem armazenamento: segue sem persistir */
    }
  };

  const definirDias = useCallback((dias: JanelaMapaDias) => {
    setFiltros((atual) => {
      const novo = { ...atual, dias };
      salvar(novo);
      return novo;
    });
  }, []);

  const alternarTipo = useCallback((tipo: TipoMapa) => {
    setFiltros((atual) => ({ ...atual, tipos: escolherTipo(atual.tipos, tipo) }));
  }, []);

  const mostrarTudo = useCallback(() => {
    setFiltros((atual) => ({ ...atual, tipos: [...TIPOS_TODOS] }));
  }, []);

  const definirRaio = useCallback((raioKm: RaioMapaKm) => {
    setFiltros((atual) => {
      const novo = { ...atual, raioKm };
      salvar(novo);
      return novo;
    });
  }, []);

  return { filtros, pronto, alternarTipo, mostrarTudo, definirRaio, definirDias };
};
