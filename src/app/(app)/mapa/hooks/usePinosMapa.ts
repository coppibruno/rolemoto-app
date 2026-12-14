"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { mapaService } from "@/lib/mapa/mapa.service";
import type { Coord, JanelaMapaDias, PinoMapa, RaioMapaKm, TipoMapa } from "@/lib/mapa/tipos";

type Entrada = {
  centro: Coord | null;
  raioKm: RaioMapaKm;
  tipos: TipoMapa[];
  dias: JanelaMapaDias;
  ativo: boolean;
};

/** Refaz a busca ao trocar centro, raio ou tipos. Resposta velha não sobrescreve a nova. */
export const usePinosMapa = ({ centro, raioKm, tipos, dias, ativo }: Entrada) => {
  const [pinos, setPinos] = useState<PinoMapa[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [truncado, setTruncado] = useState(false);
  const [versao, setVersao] = useState(0);
  const [carregou, setCarregou] = useState(false);
  const ultima = useRef(0);

  const chaveTipos = tipos.join(",");

  useEffect(() => {
    if (!ativo || !centro) return;
    const numero = ++ultima.current;
    setCarregando(true);
    setErro(null);
    mapaService
      .pinos({ lat: centro.lat, lng: centro.lng, raioKm, tipos: chaveTipos.split(",") as TipoMapa[], dias })
      .then((r) => {
        if (numero !== ultima.current) return;
        setPinos(r.pinos);
        setCarregou(true);
        setTruncado(r.truncado === true);
      })
      .catch(() => {
        if (numero !== ultima.current) return;
        setErro("Não foi possível carregar o mapa.");
      })
      .finally(() => {
        if (numero === ultima.current) setCarregando(false);
      });
  }, [ativo, centro?.lat, centro?.lng, raioKm, chaveTipos, dias, versao]); // eslint-disable-line react-hooks/exhaustive-deps

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  return { pinos, carregando, erro, truncado, recarregar, carregou };
};
