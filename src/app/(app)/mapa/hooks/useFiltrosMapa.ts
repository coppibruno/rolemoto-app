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

const CHAVE = "rolemoto.mapa.filtros";

export type FiltrosMapa = { raioKm: RaioMapaKm; tipos: TipoMapa[]; dias: JanelaMapaDias };

const PADRAO: FiltrosMapa = {
  raioKm: RAIO_PADRAO_MAPA_KM,
  tipos: [...TIPOS_MAPA],
  dias: JANELA_PADRAO_MAPA_DIAS,
};

const lerTipos = (bruto: unknown): TipoMapa[] | null => {
  if (!Array.isArray(bruto)) return null;
  const validos = TIPOS_MAPA.filter((t) => bruto.includes(t));
  return validos.length > 0 ? validos : null;
};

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
      tipos: lerTipos(salvo?.tipos) ?? PADRAO.tipos,
      dias: lerDias(salvo?.dias) ?? PADRAO.dias,
    };
  } catch {
    return PADRAO;
  }
};

const NOMES_URL: Record<string, TipoMapa> = {
  roles: "role",
  eventos: "evento",
  locais: "local",
  servicos: "servico",
};

/** O atalho "Ver no mapa" do Explorar manda `?tipos=roles,eventos&raio=50`. */
export const filtrosDaUrl = (
  base: FiltrosMapa,
  params: { tipos?: string | null; raio?: string | null },
): FiltrosMapa => {
  const doUrl = params.tipos ?
    lerTipos(params.tipos.split(",").map((t) => NOMES_URL[t.trim()] ?? t.trim())) :
    null;
  return {
    raioKm: lerRaio(params.raio) ?? base.raioKm,
    tipos: doUrl ?? base.tipos,
    dias: base.dias,
  };
};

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
      localStorage.setItem(CHAVE, JSON.stringify(novo));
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
    setFiltros((atual) => {
      const tem = atual.tipos.includes(tipo);
      // Precisa ficar pelo menos um ligado.
      if (tem && atual.tipos.length === 1) return atual;
      const tipos = TIPOS_MAPA.filter((t) => (t === tipo ? !tem : atual.tipos.includes(t)));
      const novo = { ...atual, tipos };
      salvar(novo);
      return novo;
    });
  }, []);

  const definirRaio = useCallback((raioKm: RaioMapaKm) => {
    setFiltros((atual) => {
      const novo = { ...atual, raioKm };
      salvar(novo);
      return novo;
    });
  }, []);

  return { filtros, pronto, alternarTipo, definirRaio, definirDias };
};
