"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { fraseConquista } from "@/lib/conquistas";
import { isErroAuth, isFalhaDeRede } from "@/lib/telemetria/falha-rede";
import {
  MENSAGEM_PARADO_PELA_NOTIFICACAO,
  TelemetriaGpsErro,
  obterAdapterGps,
  type TelemetriaGpsAdapter,
} from "@/lib/telemetria/telemetria-gps.adapter";
import type {
  RoleTelemetriaCreate,
  RoleTelemetriaCriada,
} from "@/types/role-telemetria";
import {
  CHAVE_ORIENTACAO_NOTIFICACAO,
  ORIENTACAO_NOTIFICACAO,
  TOAST_CONQUISTA_MS,
} from "../constants";
import { geocodePontosTelemetria } from "../../telemetria/services/geocode-telemetria.service";
import { telemetriaService } from "../../telemetria/services/telemetria.service";
import {
  MENSAGEM_AUTH_PENDENTE,
  MENSAGEM_SALVO_NO_CELULAR,
  avisarFilaVazia,
  onSyncResumo,
  type ResultadoSyncResumo,
} from "../services/sync-resumo-pendente";

export type FaseGravarRole =
  | "carregando"
  | "web"
  | "idle"
  | "gravando"
  | "resumo";

/** SPEC 074 NT6: só no Android e só até a primeira gravação iniciada. */
const precisaOrientarNotificacao = async (): Promise<boolean> => {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.getPlatform() !== "android") return false;
    return localStorage.getItem(CHAVE_ORIENTACAO_NOTIFICACAO) !== "1";
  } catch {
    return false;
  }
};

const marcarOrientacaoNotificacao = () => {
  try {
    localStorage.setItem(CHAVE_ORIENTACAO_NOTIFICACAO, "1");
  } catch {
    /* storage indisponível: volta a orientar, sem prejuízo */
  }
};

const ERRO_FOTOS_TELEMETRIA =
  "Não deu para enviar as fotos. Tente de novo ou tire as fotos para salvar.";

export const useGravarRole = () => {
  const router = useRouter();
  const [fase, setFase] = useState<FaseGravarRole>("carregando");
  const [adapter, setAdapter] = useState<TelemetriaGpsAdapter | null>(null);
  const [iniciadoEm, setIniciadoEm] = useState<string | null>(null);
  /** SPEC 072: rolê da gravação em curso (sobrevive a reabrir a tela). */
  const [sessaoRoleId, setSessaoRoleId] = useState<string | null>(null);
  const [resumo, setResumo] = useState<RoleTelemetriaCreate | null>(null);
  const [titulo, setTitulo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erroCodigo, setErroCodigo] = useState<TelemetriaGpsErro["codigo"] | null>(
    null,
  );
  const [online, setOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine,
  );
  const [frasesConquista, setFrasesConquista] = useState<string[]>([]);
  const [orientacaoNotificacao, setOrientacaoNotificacao] = useState<
    string | null
  >(null);
  const redirectRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    let cancelado = false;
    const bootstrap = async () => {
      const gps = await obterAdapterGps();
      if (cancelado) return;
      setAdapter(gps);

      if (!gps.isNative()) {
        setFase("web");
        return;
      }

      const sessao = await gps.getSession();
      if (cancelado) return;
      if (sessao) {
        setIniciadoEm(sessao.iniciadoEm);
        setSessaoRoleId(sessao.roleId ?? null);
        setFase("gravando");
        return;
      }

      const pendente = await gps.getResumoPendente();
      if (cancelado) return;
      if (pendente) {
        setResumo({ ...pendente.dados, publica: pendente.dados.publica ?? false });
        setTitulo(pendente.dados.titulo);
        if (pendente.paradoPelaNotificacao) {
          setAviso(MENSAGEM_PARADO_PELA_NOTIFICACAO);
        }
        setFase("resumo");
        return;
      }

      if (await precisaOrientarNotificacao()) {
        if (cancelado) return;
        setOrientacaoNotificacao(ORIENTACAO_NOTIFICACAO);
      }
      setFase("idle");
    };

    void bootstrap();
    return () => {
      cancelado = true;
    };
  }, []);

  // SPEC 074 NT5: "Sim, parar" na notificação com a tela aberta.
  useEffect(() => {
    const onParadaExterna = adapter?.onParadaExterna;
    if (fase !== "gravando" || !adapter || !onParadaExterna) return;
    const gps = adapter;
    return onParadaExterna(() => {
      void (async () => {
        setOcupado(true);
        try {
          await gps.getSession();
          const pendente = await gps.getResumoPendente();
          if (!pendente) {
            setIniciadoEm(null);
            setFase("idle");
            return;
          }
          let dados = {
            ...pendente.dados,
            publica: pendente.dados.publica ?? false,
          };
          try {
            const pontos = await geocodePontosTelemetria(
              dados.pontoInicio,
              dados.pontoFim,
            );
            dados = { ...dados, ...pontos };
            await gps.salvarResumoPendente({ dados });
          } catch {
            /* segue sem endereço, como na abertura com resumo pendente */
          }
          setResumo(dados);
          setTitulo(dados.titulo);
          setIniciadoEm(null);
          setAviso(MENSAGEM_PARADO_PELA_NOTIFICACAO);
          setFase("resumo");
        } finally {
          setOcupado(false);
        }
      })();
    });
  }, [fase, adapter]);

  useEffect(() => {
    const atualizar = () => setOnline(navigator.onLine);
    window.addEventListener("online", atualizar);
    window.addEventListener("offline", atualizar);
    return () => {
      window.removeEventListener("online", atualizar);
      window.removeEventListener("offline", atualizar);
    };
  }, []);

  const irParaDashboard = useCallback(
    (id: string) => {
      setResumo(null);
      setTitulo("");
      setErro(null);
      setFrasesConquista([]);
      router.replace(`/telemetria/${id}`);
    },
    [router],
  );

  useEffect(() => () => window.clearTimeout(redirectRef.current), []);

  /** Com carimbo novo, segura o redirect para a frase aparecer. `true` se segurou. */
  const concluirSalvo = useCallback(
    (criado: RoleTelemetriaCriada): boolean => {
      const frases = (criado.conquistas ?? []).map(fraseConquista);
      if (frases.length === 0) {
        irParaDashboard(criado.id);
        return false;
      }
      setFrasesConquista(frases);
      window.clearTimeout(redirectRef.current);
      redirectRef.current = window.setTimeout(
        () => irParaDashboard(criado.id),
        TOAST_CONQUISTA_MS,
      );
      return true;
    },
    [irParaDashboard],
  );

  const aoSync = useCallback(
    (resultado: ResultadoSyncResumo) => {
      if (fase !== "resumo") return;
      if (resultado.tipo === "ok") {
        if (concluirSalvo(resultado.criado)) setOcupado(true);
        return;
      }
      if (resultado.tipo === "validacao") {
        setErro(resultado.mensagem);
      }
    },
    [fase, concluirSalvo],
  );

  useEffect(() => onSyncResumo(aoSync), [aoSync]);

  /** SPEC 072: `roleId` grava vinculado ao rolê. `true` se a gravação começou. */
  const iniciar = useCallback(async (
    opcoes?: { roleId?: string | null },
  ): Promise<boolean> => {
    if (!adapter) return false;
    setErro(null);
    setErroCodigo(null);
    setOcupado(true);
    try {
      const sessao = await adapter.start(opcoes);
      setIniciadoEm(sessao.iniciadoEm);
      setSessaoRoleId(sessao.roleId ?? null);
      setFase("gravando");
      marcarOrientacaoNotificacao();
      setOrientacaoNotificacao(null);
      return true;
    } catch (e) {
      if (e instanceof TelemetriaGpsErro) {
        setErro(e.message);
        setErroCodigo(e.codigo);
      } else {
        setErro("Não foi possível iniciar a gravação.");
      }
      return false;
    } finally {
      setOcupado(false);
    }
  }, [adapter]);

  /** SPEC 072/074: texto da notificação nativa (vínculo e comboio). */
  const definirContextoGravacao = useCallback(
    async (contexto: { roleId?: string | null; compartilhando?: boolean }) => {
      try {
        await adapter?.definirContextoGravacao?.(contexto);
      } catch {
        /* só o texto da notificação: não trava a gravação */
      }
    },
    [adapter],
  );

  const finalizar = useCallback(async () => {
    if (!adapter) return;
    setErro(null);
    setErroCodigo(null);
    setOcupado(true);
    try {
      const resultado = await adapter.stop();
      const pontos = await geocodePontosTelemetria(
        resultado.dados.pontoInicio,
        resultado.dados.pontoFim,
      );
      const dados = { ...resultado.dados, ...pontos, publica: false };
      await adapter.salvarResumoPendente({ dados });
      setResumo(dados);
      setTitulo(dados.titulo);
      setIniciadoEm(null);
      setFase("resumo");
    } catch (e) {
      if (e instanceof TelemetriaGpsErro) {
        setErro(e.message);
      } else {
        setErro("Não foi possível encerrar a gravação.");
      }
    } finally {
      setOcupado(false);
    }
  }, [adapter]);

  const salvar = useCallback(async (enviarFotos?: () => Promise<string[]>) => {
    if (!resumo) return;
    setErro(null);
    setAviso(null);
    setOcupado(true);
    let fotosUrls = resumo.fotosUrls ?? [];
    if (enviarFotos) {
      try {
        fotosUrls = await enviarFotos();
      } catch {
        setErro(ERRO_FOTOS_TELEMETRIA);
        setOcupado(false);
        return;
      }
    }
    const dados = {
      ...resumo,
      titulo: titulo.trim() || resumo.titulo,
      publica: resumo.publica ?? false,
      fotosUrls,
    };
    let aguardandoToast = false;
    try {
      await adapter?.salvarResumoPendente({ dados });
      const criado = await telemetriaService.criar(dados);
      await adapter?.limparResumoPendente();
      avisarFilaVazia();
      aguardandoToast = concluirSalvo(criado);
    } catch (e) {
      if (isFalhaDeRede(e)) {
        setAviso(MENSAGEM_SALVO_NO_CELULAR);
      } else if (isErroAuth(e)) {
        setErro(MENSAGEM_AUTH_PENDENTE);
      } else {
        setErro(
          e instanceof ApiError ? e.message : "Falha ao salvar. Tente de novo.",
        );
      }
    } finally {
      setOcupado(aguardandoToast);
    }
  }, [adapter, concluirSalvo, resumo, titulo]);

  const setPublica = useCallback((publica: boolean) => {
    setResumo((atual) => (atual ? { ...atual, publica } : atual));
  }, []);

  const descartar = useCallback(async () => {
    await adapter?.limparResumoPendente();
    avisarFilaVazia();
    setResumo(null);
    setTitulo("");
    setErro(null);
    setAviso(null);
    setFase(adapter?.isNative() ? "idle" : "web");
  }, [adapter]);

  const abrirAjustes = useCallback(async () => {
    await adapter?.abrirAjustes();
  }, [adapter]);

  const fecharErro = useCallback(() => {
    setErro(null);
    setErroCodigo(null);
  }, []);

  const abrirAjustesEconomia = useCallback(async () => {
    fecharErro();
    await adapter?.abrirAjustesEconomia();
  }, [adapter, fecharErro]);

  return {
    fase,
    nativo: adapter?.isNative() ?? false,
    iniciadoEm,
    sessaoRoleId,
    definirContextoGravacao,
    resumo,
    titulo,
    setTitulo,
    setPublica,
    ocupado,
    erro,
    aviso,
    erroCodigo,
    online,
    frasesConquista,
    orientacaoNotificacao,
    iniciar,
    finalizar,
    salvar,
    descartar,
    abrirAjustes,
    abrirAjustesEconomia,
    fecharErro,
  };
};
