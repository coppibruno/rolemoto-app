"use client";

import { useEffect, useState } from "react";
import {
  CICLO_RAIO,
  DEBOUNCE_BUSCA_MS,
  QUANDO_PADRAO,
  RAIO_PADRAO,
  RITMO_PADRAO,
} from "../constants";
import { OPCOES_CATEGORIA_SERVICO } from "@/lib/categoria-servico";
import type { CategoriaServico } from "@/types/local";
import type { AbaFeed, FiltroQuando, FiltroRitmo, RaioKm } from "../types";

const isCategoriaServico = (valor: unknown): valor is CategoriaServico =>
  OPCOES_CATEGORIA_SERVICO.some((opcao) => opcao.valor === valor);

export type EstadoFeedRetorno = {
  aba: AbaFeed;
  raioKm: RaioKm;
  quando: FiltroQuando | null;
  ritmo: FiltroRitmo;
  busca: string;
  /** SPEC 076 — chip de categoria da aba Serviços. */
  categoriaServico?: CategoriaServico | null;
};

const quandoValido = (valor: unknown): valor is FiltroQuando | null => {
  if (valor == null) return true;
  if (
    valor === "hoje" ||
    valor === "amanha" ||
    valor === "fim_de_semana" ||
    valor === "proximos_roles"
  ) {
    return true;
  }
  if (typeof valor !== "object") return false;
  const data = valor as { tipo?: unknown; iso?: unknown };
  return data.tipo === "data" && typeof data.iso === "string";
};

export const lerEstadoFeed = (valor: unknown): EstadoFeedRetorno | null => {
  if (!valor || typeof valor !== "object") return null;
  const bruto = valor as Partial<EstadoFeedRetorno>;
  if (
    bruto.aba !== "roles" &&
    bruto.aba !== "eventos" &&
    bruto.aba !== "fotos" &&
    bruto.aba !== "locais" &&
    bruto.aba !== "servicos"
  ) {
    return null;
  }
  if (
    bruto.raioKm !== 25 &&
    bruto.raioKm !== 50 &&
    bruto.raioKm !== 100 &&
    bruto.raioKm !== null
  ) {
    return null;
  }
  if (
    bruto.ritmo !== "todas" &&
    bruto.ritmo !== "tranquila" &&
    bruto.ritmo !== "moderada" &&
    bruto.ritmo !== "agressiva"
  ) {
    return null;
  }
  if (typeof bruto.busca !== "string" || !quandoValido(bruto.quando)) return null;
  return {
    aba: bruto.aba,
    raioKm: bruto.raioKm,
    quando: bruto.quando,
    ritmo: bruto.ritmo,
    busca: bruto.busca,
    categoriaServico: isCategoriaServico(bruto.categoriaServico) ?
      bruto.categoriaServico :
      null,
  };
};

export const useFiltrosFeed = () => {
  const [raioKm, setRaioKm] = useState<RaioKm>(RAIO_PADRAO);
  const [quando, setQuando] = useState<FiltroQuando | null>(QUANDO_PADRAO);
  const [ritmo, setRitmo] = useState<FiltroRitmo>(RITMO_PADRAO);
  const [busca, setBusca] = useState("");
  const [buscaDebounced, setBuscaDebounced] = useState("");

  useEffect(() => {
    const id = window.setTimeout(() => setBuscaDebounced(busca), DEBOUNCE_BUSCA_MS);
    return () => window.clearTimeout(id);
  }, [busca]);

  const ciclarRaio = () => {
    const idx = CICLO_RAIO.indexOf(raioKm);
    const proximo = CICLO_RAIO[(idx + 1) % CICLO_RAIO.length];
    setRaioKm(proximo);
  };

  const alternarQuando = (valor: Exclude<FiltroQuando, { tipo: "data" }>) => {
    setQuando((atual) => (atual === valor ? null : valor));
  };

  const escolherData = (iso: string) => {
    setQuando({ tipo: "data", iso });
  };

  const limparData = () => {
    setQuando((atual) =>
      atual && typeof atual === "object" ? null : atual
    );
  };

  /** Volta ao filtro de data padrão (SPEC 093 AB9: "Limpar" do chip em outras abas). */
  const limparQuando = () => setQuando(QUANDO_PADRAO);

  const restaurar = (salvo: {
    raioKm: RaioKm;
    quando: FiltroQuando | null;
    ritmo: FiltroRitmo;
    busca: string;
  }) => {
    setRaioKm(salvo.raioKm);
    setQuando(salvo.quando);
    setRitmo(salvo.ritmo);
    setBusca(salvo.busca);
    setBuscaDebounced(salvo.busca);
  };

  return {
    raioKm,
    setRaioKm,
    ciclarRaio,
    quando,
    alternarQuando,
    escolherData,
    limparData,
    limparQuando,
    ritmo,
    setRitmo,
    busca,
    setBusca,
    buscaDebounced,
    restaurar,
  };
};
