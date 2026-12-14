"use client";

import { useCallback, useState } from "react";
import { ApiError } from "@/lib/api";
import { relampagoService } from "@/lib/mapa/relampago.service";
import type { RelampagoMapa } from "@/lib/mapa/tipos";
import { prepararFotoStory } from "@/lib/preparar-foto-story";

export const PRECISAO_MAX_RELAMPAGO_M = 80;
export const LIMITE_FRASE = 60;
export const LIMITE_DESCRICAO = 200;
export const MAX_MARCADOS = 10;

export const MSG_GPS_NEGADO = "Sem acesso à localização. Ative o GPS e permita o acesso para criar um relâmpago.";
export const MSG_GPS_IMPRECISO = "GPS impreciso. Vá para um lugar aberto e tente de novo.";
export const MSG_GPS_FALHA = "Não foi possível pegar a sua posição. Tente de novo.";

export const obterGpsPreciso = (): Promise<GeolocationPosition> =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(Object.assign(new Error("indisponivel"), { code: 2 }));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  });

/** Traduz o erro do GPS para a mensagem da sheet. */
export const mensagemGps = (e: unknown): string => {
  const codigo = (e as { code?: number })?.code;
  return codigo === 1 ? MSG_GPS_NEGADO : MSG_GPS_FALHA;
};

/** Q15: GPS, foto comprimida no aparelho, amigos marcados e publicação. */
export const useCriarRelampago = (onCriado: (r: RelampagoMapa) => void) => {
  const [frase, setFrase] = useState("");
  const [descricao, setDescricao] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const alternarMarcado = useCallback((uid: string) => {
    setMarcados((atual) =>
      atual.includes(uid) ?
        atual.filter((u) => u !== uid) :
        atual.length >= MAX_MARCADOS ? atual : [...atual, uid],
    );
  }, []);

  const escolherFoto = useCallback(async (arquivo: File | null) => {
    setFoto(arquivo ? await prepararFotoStory(arquivo) : null);
  }, []);

  const publicar = useCallback(async () => {
    if (enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      let pos: GeolocationPosition;
      try {
        pos = await obterGpsPreciso();
      } catch (e) {
        setErro(mensagemGps(e));
        return;
      }
      const { latitude, longitude, accuracy } = pos.coords;
      if (!Number.isFinite(accuracy) || accuracy > PRECISAO_MAX_RELAMPAGO_M) {
        setErro(MSG_GPS_IMPRECISO);
        return;
      }
      let criado = await relampagoService.criar({
        lat: latitude,
        lng: longitude,
        accuracy,
        frase: frase.trim(),
        descricao: descricao.trim(),
        marcados,
      });
      if (foto) {
        try {
          const fotoUrl = await relampagoService.enviarFoto(criado.id, foto);
          criado = { ...criado, fotoUrl };
        } catch {
          // O pin já existe: a foto é opcional, então segue sem ela.
        }
      }
      onCriado(criado);
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível publicar. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }, [enviando, frase, descricao, marcados, foto, onCriado]);

  return {
    frase, setFrase, descricao, setDescricao, foto, escolherFoto,
    marcados, alternarMarcado, enviando, erro, publicar,
  };
};
