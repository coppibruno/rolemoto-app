"use client";

import { useEffect, useMemo, useState } from "react";
import type { Coord } from "@/lib/mapa/tipos";
import {
  anelParaCoords, contornosDosEstados, contornosDosMunicipios,
  type DadosDesbravado, type Malha,
} from "@/lib/desbravado/desbravado";
import { carregarDesbravado, carregarMalha } from "@/lib/desbravado/dados";
import { medindo } from "@/lib/medir";
import type { CamadaDesbravado } from "../tipos-mapa";

/** Carrega a camada pessoal quando "Onde já rodei" liga. Só o próprio usuário recebe dados. */
export const useDesbravado = (ativo: boolean) => {
  const [dados, setDados] = useState<DadosDesbravado | null>(null);
  const [malha, setMalha] = useState<Malha | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    setCarregando(true);
    setErro(false);
    Promise.all([
      medindo("onde_ja_rodei", "trajetos", carregarDesbravado()),
      medindo("onde_ja_rodei", "mapa", carregarMalha()),
    ])
      .then(([d, m]) => {
        if (!vivo) return;
        setDados(d);
        setMalha(m);
      })
      .catch(() => vivo && setErro(true))
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, [ativo, tentativa]);

  const camada = useMemo<CamadaDesbravado | null>(() => {
    if (!ativo || !dados || !malha) return null;
    const codigos = new Set(dados.placar.municipios);
    const contornos: Coord[][] = contornosDosMunicipios(malha, codigos);
    const estados = [
      ...contornosDosEstados(malha, codigos),
      ...(dados.exterior ?? []).flatMap((r) => r.contornos),
    ].map(anelParaCoords);
    return { tracados: dados.tracados, contornos, estados };
  }, [ativo, dados, malha]);

  return {
    dados,
    malha,
    camada,
    carregando,
    erro,
    recarregar: () => setTentativa((n) => n + 1),
  };
};
