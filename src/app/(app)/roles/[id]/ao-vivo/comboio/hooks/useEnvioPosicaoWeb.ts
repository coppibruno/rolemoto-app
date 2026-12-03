"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { comboioService } from "@/lib/comboio/comboio.service";
import type { PosicaoComboio } from "@/types/comboio";

type Args = {
  roleId: string;
  /** Liga o envio (compartilhando e sem gravação nativa vinculada a este rolê). */
  ativo: boolean;
  intervaloMs: number;
  /** 403/404/409: o servidor parou de aceitar; quem chama recarrega o estado. */
  onRecusado: () => void;
};

/**
 * SPEC 072 CB8 — fallback em primeiro plano: com a tela aberta, manda a última
 * posição do `watchPosition` a cada `intervaloMs`. Com a tela bloqueada o
 * navegador para (por isso o aviso na tela).
 */
export const useEnvioPosicaoWeb = ({ roleId, ativo, intervaloMs, onRecusado }: Args) => {
  const [semPermissao, setSemPermissao] = useState(false);
  const ultima = useRef<PosicaoComboio | null>(null);
  const recusadoRef = useRef(onRecusado);
  recusadoRef.current = onRecusado;

  useEffect(() => {
    if (!ativo || typeof navigator === "undefined" || !navigator.geolocation) return;
    setSemPermissao(false);
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, speed, heading } = pos.coords;
        ultima.current = {
          lat: latitude,
          lng: longitude,
          precisaoM: Number.isFinite(accuracy) ? accuracy : null,
          velocidadeKmh:
            speed !== null && Number.isFinite(speed) && speed >= 0
              ? Math.round(speed * 36) / 10
              : null,
          rumo: heading !== null && Number.isFinite(heading) ? heading : null,
        };
      },
      (erro) => {
        if (erro.code === erro.PERMISSION_DENIED) setSemPermissao(true);
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    );

    let enviando = false;
    const enviar = async () => {
      const posicao = ultima.current;
      if (!posicao || enviando || document.visibilityState !== "visible") return;
      enviando = true;
      try {
        await comboioService.enviarPosicao(roleId, posicao);
      } catch (falha) {
        if (
          falha instanceof ApiError &&
          [403, 404, 409].includes(falha.status)
        ) {
          recusadoRef.current();
        }
        // 429 (outro aparelho/nativo já enviou) e rede: tenta no próximo ciclo.
      } finally {
        enviando = false;
      }
    };

    const primeiro = window.setTimeout(() => void enviar(), 2_000);
    const id = window.setInterval(() => void enviar(), intervaloMs);
    return () => {
      navigator.geolocation.clearWatch(watchId);
      window.clearTimeout(primeiro);
      window.clearInterval(id);
    };
  }, [ativo, intervaloMs, roleId]);

  return { semPermissao };
};
