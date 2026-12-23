"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { fraseConquista } from "@/lib/conquistas";
import type { BandeiraNova } from "@/types/bandeira";
import { medir } from "@/lib/medir";
import { isErroAuth, isFalhaDeRede } from "@/lib/telemetria/falha-rede";
import {
  MENSAGEM_ENCERRADO_POR_LIMITE,
  MENSAGEM_PARADO_PELA_NOTIFICACAO,
  TelemetriaGpsErro,
  obterAdapterGps,
  type TelemetriaGpsAdapter,
} from "@/lib/telemetria/telemetria-gps.adapter";
import type {
  RoleTelemetriaCreate,
  RoleTelemetriaCriada,
  SessaoTelemetriaLocal,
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

/** SPEC 088: "Retomar" da notificação abre `/gravar-role?retomar=1`. */
const PARAM_RETOMAR = "retomar";

const pediuRetomar = (): boolean => {
  try {
    return new URLSearchParams(window.location.search).get(PARAM_RETOMAR) === "1";
  } catch {
    return false;
  }
};

/** Tira o `?retomar=1` para recarregar a tela não retomar de novo. */
const limparPedidoRetomar = () => {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(PARAM_RETOMAR)) return;
    url.searchParams.delete(PARAM_RETOMAR);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  } catch {
    /* sem history: segue */
  }
};

const avisoDoResumo = (pendente: {
  paradoPelaNotificacao?: boolean;
  encerradoPorLimite?: boolean;
}): string | null =>
  pendente.encerradoPorLimite
    ? MENSAGEM_ENCERRADO_POR_LIMITE
    : pendente.paradoPelaNotificacao
      ? MENSAGEM_PARADO_PELA_NOTIFICACAO
      : null;

const ERRO_FOTOS_TELEMETRIA =
  "Não deu para enviar as fotos. Tente de novo ou tire as fotos para salvar.";

export const useGravarRole = () => {
  const router = useRouter();
  const [fase, setFase] = useState<FaseGravarRole>("carregando");
  const [adapter, setAdapter] = useState<TelemetriaGpsAdapter | null>(null);
  // App instalado anterior à SPEC 088 não tem pausa nativa: esconde o botão.
  const [pausaNativa, setPausaNativa] = useState(false);
  const [iniciadoEm, setIniciadoEm] = useState<string | null>(null);
  /** SPEC 072: rolê da gravação em curso (sobrevive a reabrir a tela). */
  const [sessaoRoleId, setSessaoRoleId] = useState<string | null>(null);
  /** SPEC 088: epoch ms da pausa em aberto; `null` = gravando. */
  const [pausadoEm, setPausadoEm] = useState<number | null>(null);
  const [tempoPausadoMs, setTempoPausadoMs] = useState(0);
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
  const [bandeirasNovas, setBandeirasNovas] = useState<BandeiraNova[]>([]);
  const [orientacaoNotificacao, setOrientacaoNotificacao] = useState<
    string | null
  >(null);
  /** SPEC 091 AP1: `false` = só "durante o uso"; a gravação para com a tela apagada. */
  const [segundoPlano, setSegundoPlano] = useState<boolean | null>(null);
  const redirectRef = useRef<number | undefined>(undefined);

  const aplicarSessao = useCallback((sessao: SessaoTelemetriaLocal) => {
    setIniciadoEm(sessao.iniciadoEm);
    setSessaoRoleId(sessao.roleId ?? null);
    setPausadoEm(sessao.pausadoEm ?? null);
    setTempoPausadoMs(sessao.tempoPausadoMs ?? 0);
  }, []);

  /** Resumo pendente (parada pela notificação ou 7 dias) → tela de resumo. */
  const abrirResumoPendente = useCallback(
    async (gps: TelemetriaGpsAdapter): Promise<boolean> => {
      const pendente = await gps.getResumoPendente();
      if (!pendente) return false;
      let dados = { ...pendente.dados, publica: pendente.dados.publica ?? false };
      try {
        const pontos = await geocodePontosTelemetria(dados.pontoInicio, dados.pontoFim);
        dados = { ...dados, ...pontos };
        await gps.salvarResumoPendente({ dados });
      } catch {
        /* segue sem endereço, como na abertura com resumo pendente */
      }
      setResumo(dados);
      setTitulo(dados.titulo);
      setIniciadoEm(null);
      setPausadoEm(null);
      setTempoPausadoMs(0);
      setAviso(avisoDoResumo(pendente));
      setFase("resumo");
      return true;
    },
    [],
  );

  useEffect(() => {
    let cancelado = false;
    const bootstrap = async () => {
      const gps = await obterAdapterGps();
      if (cancelado) return;
      setAdapter(gps);
      void gps.suportaPausa?.().then((ok) => {
        if (!cancelado) setPausaNativa(ok);
      });

      if (!gps.isNative()) {
        setFase("web");
        return;
      }

      const sessao = await gps.getSession();
      if (cancelado) return;
      if (sessao) {
        aplicarSessao(sessao);
        setFase("gravando");
        // SPEC 088: "Retomar" da notificação/lembrete abre a tela com `?retomar=1`.
        if (pediuRetomar()) {
          limparPedidoRetomar();
          if (sessao.pausadoEm != null && gps.retomar) {
            setOcupado(true);
            try {
              const retomada = await gps.retomar();
              if (cancelado) return;
              if (retomada) aplicarSessao(retomada);
              else await abrirResumoPendente(gps);
            } catch (e) {
              setErro(
                e instanceof TelemetriaGpsErro ? e.message : "Não foi possível retomar a gravação.",
              );
              if (e instanceof TelemetriaGpsErro) setErroCodigo(e.codigo);
            } finally {
              setOcupado(false);
            }
          }
        }
        return;
      }
      limparPedidoRetomar();

      const pendente = await gps.getResumoPendente();
      if (cancelado) return;
      if (pendente) {
        setResumo({ ...pendente.dados, publica: pendente.dados.publica ?? false });
        setTitulo(pendente.dados.titulo);
        setAviso(avisoDoResumo(pendente));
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
  }, [aplicarSessao, abrirResumoPendente]);

  // SPEC 091 AP1: sem "o tempo todo", a tela avisa para manter o app aberto.
  useEffect(() => {
    if (fase !== "gravando" || !adapter?.segundoPlanoLiberado) return;
    let cancelado = false;
    void adapter.segundoPlanoLiberado().then((ok) => {
      if (!cancelado) setSegundoPlano(ok);
    });
    return () => {
      cancelado = true;
    };
  }, [fase, adapter]);

  // SPEC 088: "Pausar" na notificação com a tela aberta.
  useEffect(() => {
    const onPausaExterna = adapter?.onPausaExterna;
    if (fase !== "gravando" || !adapter || !onPausaExterna) return;
    const gps = adapter;
    return onPausaExterna(() => {
      void gps.getSession().then((sessao) => {
        if (sessao) aplicarSessao(sessao);
      });
    });
  }, [fase, adapter, aplicarSessao]);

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
          if (!(await abrirResumoPendente(gps))) {
            setIniciadoEm(null);
            setPausadoEm(null);
            setFase("idle");
          }
        } finally {
          setOcupado(false);
        }
      })();
    });
  }, [fase, adapter, abrirResumoPendente]);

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
      setBandeirasNovas([]);
      router.replace(`/telemetria/${id}`);
    },
    [router],
  );

  useEffect(() => () => window.clearTimeout(redirectRef.current), []);

  /**
   * Com carimbo ou bandeira nova, segura o redirect para o aviso aparecer. `true` se segurou.
   * Os dois avisos vêm em sequência (carimbo, depois bandeira), nunca sobrepostos.
   */
  const concluirSalvo = useCallback(
    (criado: RoleTelemetriaCriada): boolean => {
      const frases = (criado.conquistas ?? []).map(fraseConquista);
      const bandeiras = criado.bandeirasNovas ?? [];
      if (frases.length === 0 && bandeiras.length === 0) {
        irParaDashboard(criado.id);
        return false;
      }
      window.clearTimeout(redirectRef.current);
      if (frases.length === 0) {
        setBandeirasNovas(bandeiras);
        redirectRef.current = window.setTimeout(
          () => irParaDashboard(criado.id),
          TOAST_CONQUISTA_MS,
        );
        return true;
      }
      setFrasesConquista(frases);
      redirectRef.current = window.setTimeout(() => {
        if (bandeiras.length === 0) {
          irParaDashboard(criado.id);
          return;
        }
        setFrasesConquista([]);
        setBandeirasNovas(bandeiras);
        redirectRef.current = window.setTimeout(
          () => irParaDashboard(criado.id),
          TOAST_CONQUISTA_MS,
        );
      }, TOAST_CONQUISTA_MS);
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
      aplicarSessao(sessao);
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
  }, [adapter, aplicarSessao]);

  /** SPEC 088: desliga o GPS; o rolê segue o mesmo. */
  const pausar = useCallback(async () => {
    if (!adapter?.pausar) return;
    setErro(null);
    setErroCodigo(null);
    setOcupado(true);
    try {
      aplicarSessao(await adapter.pausar());
    } catch (e) {
      setErro(e instanceof TelemetriaGpsErro ? e.message : "Não foi possível pausar a gravação.");
    } finally {
      setOcupado(false);
    }
  }, [adapter, aplicarSessao]);

  const retomar = useCallback(async () => {
    if (!adapter?.retomar) return;
    setErro(null);
    setErroCodigo(null);
    setOcupado(true);
    try {
      const sessao = await adapter.retomar();
      if (sessao) aplicarSessao(sessao);
      else await abrirResumoPendente(adapter);
    } catch (e) {
      if (e instanceof TelemetriaGpsErro) {
        setErro(e.message);
        setErroCodigo(e.codigo);
      } else {
        setErro("Não foi possível retomar a gravação.");
      }
    } finally {
      setOcupado(false);
    }
  }, [adapter, aplicarSessao, abrirResumoPendente]);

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

  const finalizar = useCallback(async (antes?: () => Promise<void>) => {
    if (!adapter) return;
    setErro(null);
    setErroCodigo(null);
    setOcupado(true);
    try {
      await antes?.();
      const inicio = performance.now();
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
      setPausadoEm(null);
      setTempoPausadoMs(0);
      setFase("resumo");
      medir("finalizar_passeio", performance.now() - inicio, "avulso");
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

  /** SPEC 091 AP1: a localização "o tempo todo" já está liberada? (sem o adapter nativo, sim) */
  const temSegundoPlano = useCallback(async (): Promise<boolean> => {
    if (!adapter?.segundoPlanoLiberado) return true;
    try {
      return await adapter.segundoPlanoLiberado();
    } catch {
      return false;
    }
  }, [adapter]);

  /** Abre o pedido (e os ajustes do Android). `true` se a pessoa liberou. */
  const pedirSegundoPlano = useCallback(async (): Promise<boolean> => {
    if (!adapter?.pedirSegundoPlano) return true;
    try {
      return await adapter.pedirSegundoPlano();
    } catch {
      return false;
    }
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
    pausadoEm,
    tempoPausadoMs,
    podePausar: pausaNativa && Boolean(adapter?.pausar && adapter?.retomar),
    pausar,
    retomar,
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
    bandeirasNovas,
    orientacaoNotificacao,
    segundoPlano,
    temSegundoPlano,
    pedirSegundoPlano,
    iniciar,
    finalizar,
    salvar,
    descartar,
    abrirAjustes,
    abrirAjustesEconomia,
    fecharErro,
  };
};
