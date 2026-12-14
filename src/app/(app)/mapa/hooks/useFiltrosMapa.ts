"use client";

import { useCallback, useEffect, useState } from "react";
import {
  JANELA_PADRAO_MAPA_DIAS,
  JANELAS_MAPA_DIAS,
  RAIO_PADRAO_MAPA_KM,
  RAIOS_MAPA_KM,
  TIPO_PADRAO_MAPA,
  TIPOS_MAPA,
  type JanelaMapaDias,
  type RaioMapaKm,
  type TipoMapa,
} from "@/lib/mapa/tipos";

// v2: padrões novos (50 km, 60 dias). Os tipos não ficam salvos: o Mapa sempre abre em Eventos.
const CHAVE = "rolemoto.mapa.filtros.v2";

export type FiltrosMapa = { raioKm: RaioMapaKm; tipos: TipoMapa[]; dias: JanelaMapaDias };

const PADRAO: FiltrosMapa = {
  raioKm: RAIO_PADRAO_MAPA_KM,
  tipos: [TIPO_PADRAO_MAPA],
  dias: JANELA_PADRAO_MAPA_DIAS,
};

/** Um tipo por vez: de uma lista (ex.: da URL) vale o primeiro válido. */
const lerTipos = (bruto: unknown): TipoMapa[] | null => {
  if (!Array.isArray(bruto)) return null;
  const primeiro = bruto.find((t): t is TipoMapa => (TIPOS_MAPA as readonly string[]).includes(t));
  return primeiro ? [primeiro] : null;
};

/** Escolher um tipo troca o anterior (seleção única); tocar no que já está ligado não desliga. */
export const escolherTipo = (_atual: readonly TipoMapa[], tipo: TipoMapa): TipoMapa[] => [tipo];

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

const NOMES_URL: Record<string, TipoMapa> = {
  roles: "role",
  eventos: "evento",
  locais: "local",
  rotabiker: "rotabiker",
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
    setFiltros((atual) => {
      if (atual.tipos.length === 1 && atual.tipos[0] === tipo) return atual;
      return { ...atual, tipos: escolherTipo(atual.tipos, tipo) };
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
