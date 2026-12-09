"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { comboioService } from "@/lib/comboio/comboio.service";
import { obterAdapterGps, type TelemetriaGpsAdapter } from "@/lib/telemetria/telemetria-gps.adapter";
import type { RespostaComboio } from "@/types/comboio";
import {
  COPY_COMBOIO,
  INTERVALO_POLLING_AGUARDANDO_MS,
  INTERVALO_POLLING_PADRAO_MS,
} from "../constants";
import { useEnvioPosicaoWeb } from "./useEnvioPosicaoWeb";

/** Como a posição sai deste aparelho. */
export type CanalEnvio = "nativo_gravando" | "app_tela_aberta" | "web";

/**
 * SPEC 072 CB9/CB10 — polling do `GET /roles/:id/comboio` (~12 s, só com a
 * aba visível), interruptor de compartilhar e envio pela tela quando não há
 * gravação nativa vinculada a este rolê.
 */
export const useComboio = (roleId: string) => {
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid ?? null;

  const [dados, setDados] = useState<RespostaComboio | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [alterando, setAlterando] = useState(false);
  const [ticket, setTicket] = useState(0);
  const [desvioMs, setDesvioMs] = useState(0);
  const [canal, setCanal] = useState<CanalEnvio>("web");
  const adapterRef = useRef<TelemetriaGpsAdapter | null>(null);
  const primeira = useRef(true);

  const recarregar = useCallback(() => setTicket((n) => n + 1), []);

  // Canal: gravação nativa vinculada a este rolê manda pelo segundo plano.
  useEffect(() => {
    let cancelado = false;
    const detectar = async () => {
      try {
        const adapter = await obterAdapterGps();
        adapterRef.current = adapter;
        if (!adapter.isNative()) {
          if (!cancelado) setCanal("web");
          return;
        }
        const sessao = await adapter.getSession();
        if (!cancelado) {
          setCanal(sessao?.roleId === roleId ? "nativo_gravando" : "app_tela_aberta");
        }
      } catch {
        if (!cancelado) setCanal("web");
      }
    };
    void detectar();
    return () => {
      cancelado = true;
    };
  }, [roleId]);

  useEffect(() => {
    if (!uid) return;
    let cancelado = false;
    if (primeira.current) setCarregando(true);
    const carregar = async () => {
      try {
        const obtido = await comboioService.buscar(roleId);
        if (cancelado) return;
        setDados(obtido);
        setErro(null);
        const servidor = Date.parse(obtido.agora);
        if (!Number.isNaN(servidor)) setDesvioMs(servidor - Date.now());
      } catch (falha) {
        if (cancelado) return;
        if (falha instanceof ApiError && falha.status === 401) {
          router.replace("/login");
          return;
        }
        if (falha instanceof ApiError && falha.status === 403) {
          setErro(COPY_COMBOIO.semAcesso);
        } else if (falha instanceof ApiError && falha.status === 404) {
          setErro(COPY_COMBOIO.indisponivel);
        } else if (primeira.current) {
          setErro(COPY_COMBOIO.erroCarregar);
        }
        // Falha no meio do polling: mantém a última lista na tela.
      } finally {
        if (!cancelado) {
          primeira.current = false;
          setCarregando(false);
        }
      }
    };
    void carregar();
    return () => {
      cancelado = true;
    };
  }, [roleId, uid, router, ticket]);

  const intervaloMs = (dados?.config.intervaloEnvioSeg ?? 0) * 1000 || INTERVALO_POLLING_PADRAO_MS;
  // Alguém acabou de ligar e o GPS ainda não deu a 1ª posição: busca mais
  // rápido para o piloto aparecer no mapa sem precisar sair e voltar.
  const aguardando = (dados?.aguardandoSinal?.length ?? 0) > 0;
  const intervaloLeituraMs = aguardando
    ? Math.min(intervaloMs, INTERVALO_POLLING_AGUARDANDO_MS)
    : intervaloMs;

  // CB9: atualiza sem recarregar a página; pausa com a aba escondida.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") recarregar();
    }, intervaloLeituraMs);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") recarregar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [intervaloLeituraMs, recarregar]);

  const compartilhando = dados?.eu.compartilhando ?? false;
  const aoVivo = dados?.status === "ao_vivo";

  const { semPermissao } = useEnvioPosicaoWeb({
    roleId,
    ativo: aoVivo && compartilhando && canal !== "nativo_gravando",
    intervaloMs,
    onRecusado: recarregar,
  });

  const alternar = useCallback(async () => {
    if (!dados || alterando) return;
    const ativo = !dados.eu.compartilhando;
    setAlterando(true);
    setErroAcao(null);
    try {
      await comboioService.compartilhar(roleId, ativo);
      setDados((atual) =>
        atual ? { ...atual, eu: { ...atual.eu, compartilhando: ativo } } : atual,
      );
      if (canal === "nativo_gravando") {
        await adapterRef.current
          ?.definirContextoGravacao?.({ roleId, compartilhando: ativo })
          .catch(() => undefined);
      }
      recarregar();
    } catch (falha) {
      setErroAcao(falha instanceof ApiError ? falha.message : COPY_COMBOIO.erroAlternar);
      recarregar();
    } finally {
      setAlterando(false);
    }
  }, [alterando, canal, dados, recarregar, roleId]);

  return {
    uid,
    dados,
    carregando,
    erro,
    erroAcao,
    alterando,
    desvioMs,
    canal,
    semPermissao,
    compartilhando,
    aoVivo,
    alternar,
    recarregar,
  };
};
