"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { comboioService } from "@/lib/comboio/comboio.service";
import { roleAoVivoService } from "@/lib/role-ao-vivo/role-ao-vivo.service";
import { obterAdapterGps, TelemetriaGpsErro } from "@/lib/telemetria/telemetria-gps.adapter";
import { useEnvioPosicaoWeb } from "@/app/(app)/roles/[id]/ao-vivo/comboio/hooks/useEnvioPosicaoWeb";
import { aoVivoService } from "@/app/(app)/roles/[id]/ao-vivo/services/ao-vivo.service";
import { onSyncResumo } from "@/app/(app)/gravar-role/services/sync-resumo-pendente";
import { useEmAndamento } from "./EmAndamentoProvider";
import { finalizarGravacaoDoRole, type RoleGravado } from "./finalizar-gravacao-role";

const chaveParou = (roleId: string) => `rolemoto.loc.parou.${roleId}`;
/** O piloto finalizou a participação: o banner desse rolê some. */
const chaveFinalizou = (roleId: string) => `rolemoto.role.finalizou.${roleId}`;
const INTERVALO_ENVIO_WEB_MS = 12_000;

const lerFlag = (chave: string): boolean => {
  try {
    return localStorage.getItem(chave) === "1";
  } catch {
    return false;
  }
};
const gravarFlag = (chave: string, valor: boolean) => {
  try {
    if (valor) localStorage.setItem(chave, "1");
    else localStorage.removeItem(chave);
  } catch {
    /* storage indisponível */
  }
};

/**
 * Lógica única (montada uma vez, em `CompartilhamentoAoVivoProvider`).
 * SPEC 076 CR7 — regra do app: rolê meu `ao_vivo`, com localização ao vivo,
 * consentido e ainda sem compartilhar → inicia sozinho (gravação vinculada ao
 * rolê + posição para o comboio). Parar à mão não religa nesse rolê.
 */
export type ErroLocalizacao = { codigo: string | null; mensagem: string; dica?: string };

const LIMITE_INICIO_MS = 25_000;
export const MENSAGEM_FALHA_INICIO = "Não foi possível iniciar a localização. Tente de novo.";

const comLimite = <T,>(promessa: Promise<T>, ms: number): Promise<T> =>
  new Promise((resolve, reject) => {
    const id = window.setTimeout(() => reject(new Error("timeout")), ms);
    promessa.then(
      (valor) => {
        window.clearTimeout(id);
        resolve(valor);
      },
      (erro) => {
        window.clearTimeout(id);
        reject(erro);
      },
    );
  });

/** Onde o início parou: vai no aviso de erro para o diagnóstico (ex.: "inicio-gravacao-tempo"). */
type Progresso = { etapa: string };

/**
 * Antes do limite de tempo: economia de bateria e permissões. Os pedidos de
 * permissão podem abrir diálogo do sistema e têm limite próprio no adapter.
 */
const prepararLocalizacao = async (progresso: Progresso): Promise<boolean> => {
  progresso.etapa = "adapter";
  const adapter = await obterAdapterGps();
  if (!adapter.isNative()) return false;
  progresso.etapa = "economia";
  // Mesma validação da telemetria: economia de bateria corta o GPS.
  if (await adapter.economiaAfetaGps?.()) {
    throw new TelemetriaGpsErro(
      "economia_bateria",
      "A economia de bateria desliga o GPS com a tela apagada.",
    );
  }
  progresso.etapa = "permissoes";
  if (adapter.exigirPermissoes) {
    await adapter.exigirPermissoes();
  } else if (!((await adapter.pedirPermissoes?.()) ?? true)) {
    throw new TelemetriaGpsErro(
      "permissao_background",
      "Precisamos da localização sempre para compartilhar com a tela apagada.",
    );
  }
  return true;
};

/**
 * Liga a localização do rolê: gravação nativa vinculada + posição para o
 * comboio. Serve ao início automático e ao botão "Iniciar localização".
 * Qualquer falha vira exceção (nada fica em silêncio); depois das permissões,
 * nunca passa do limite.
 */
const iniciarLocalizacaoDoRole = async (roleId: string, progresso: Progresso): Promise<boolean> => {
  const nativo = await prepararLocalizacao(progresso);
  const ligar = async () => {
    const adapter = await obterAdapterGps();
    if (nativo) {
      progresso.etapa = "sessao";
      let sessao = await adapter.getSession();
      // Sobra de outro rolê (o líder encerrou e a gravação ficou aberta): fecha e
      // guarda o resumo, senão o comboio deste rolê nunca recebe posição.
      if (sessao?.roleId && sessao.roleId !== roleId) {
        progresso.etapa = "sobra";
        await finalizarGravacaoDoRole(adapter, sessao.roleId, "encerrado").catch(() => null);
        sessao = await adapter.getSession();
      }
      progresso.etapa = "gravacao";
      if (!sessao) await adapter.start({ roleId });
    }
    progresso.etapa = "servidor";
    await comboioService.compartilhar(roleId, true);
    progresso.etapa = "contexto";
    await adapter
      .definirContextoGravacao?.({ roleId, compartilhando: true })
      .catch(() => undefined);
  };
  await comLimite(ligar(), LIMITE_INICIO_MS);
  return nativo;
};

const erroDaFalha = (falha: unknown, progresso: Progresso): ErroLocalizacao => {
  if (falha instanceof TelemetriaGpsErro) return { codigo: falha.codigo, mensagem: falha.message };
  const tempo = falha instanceof Error && falha.message === "timeout" ? "-tempo" : "";
  console.warn("[localizacao] falha ao iniciar", progresso.etapa, falha);
  return {
    codigo: "falha_inicio",
    mensagem: MENSAGEM_FALHA_INICIO,
    dica: `Código: inicio-${progresso.etapa}${tempo}`,
  };
};

export const useLogicaCompartilhamento = () => {
  const { role, sincronizadoEm, recarregar } = useEmAndamento();
  const pathname = usePathname();
  const [nativo, setNativo] = useState(false);
  const [parando, setParando] = useState(false);
  const [iniciando, setIniciando] = useState(false);
  const iniciandoRef = useRef(false);
  const [erro, setErro] = useState<ErroLocalizacao | null>(null);
  const tentando = useRef<string | null>(null);
  const [finalizadoId, setFinalizadoId] = useState<string | null>(null);
  const [gravado, setGravado] = useState<RoleGravado | null>(null);
  const verificandoFim = useRef(false);

  const roleId = role?.id ?? null;
  const finalizou =
    role !== null && (finalizadoId === role.id || lerFlag(chaveFinalizou(role.id)));
  const devido =
    role !== null &&
    role.status === "ao_vivo" &&
    role.localizacaoAoVivo &&
    role.consentiu &&
    !role.compartilhando &&
    !lerFlag(chaveParou(role.id));

  useEffect(() => {
    if (!role || !devido || tentando.current === role.id || iniciandoRef.current) return;
    tentando.current = role.id;
    const id = role.id;
    iniciandoRef.current = true;
    setIniciando(true);
    const progresso: Progresso = { etapa: "inicio" };
    void (async () => {
      try {
        setNativo(await iniciarLocalizacaoDoRole(id, progresso));
      } catch (falha) {
        if (falha instanceof TelemetriaGpsErro) {
          // Não tenta de novo sozinho: avisa e espera o toque do usuário
          // (ou a volta dos ajustes, tratada abaixo).
          setErro(erroDaFalha(falha, progresso));
          recarregar();
          return;
        }
        // Sem rede ou travou: tenta de novo em 30 s; o botão também liga à mão.
        console.warn("[localizacao] início automático falhou", progresso.etapa, falha);
      } finally {
        iniciandoRef.current = false;
        setIniciando(false);
      }
      recarregar();
      window.setTimeout(() => {
        if (tentando.current === id) tentando.current = null;
      }, 30_000);
    })();
  }, [role, devido, recarregar]);

  // Voltou dos ajustes de bateria com o aviso aberto: se a economia saiu,
  // fecha o aviso e liga a localização sem precisar tocar de novo.
  useEffect(() => {
    if (erro?.codigo !== "economia_bateria") return;
    const aoVoltar = () => {
      if (document.visibilityState !== "visible") return;
      void obterAdapterGps().then(async (adapter) => {
        if (await adapter.economiaAfetaGps?.()) return;
        setErro(null);
        tentando.current = null;
        recarregar();
      });
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [erro, recarregar]);

  useEffect(() => {
    let cancelado = false;
    void obterAdapterGps().then((a) => {
      if (!cancelado) setNativo(a.isNative());
    });
    return () => {
      cancelado = true;
    };
  }, []);

  // Fallback em primeiro plano (web/PWA e nativo sem sessão vinculada). Na tela
  // do comboio o próprio hook dela já envia.
  useEnvioPosicaoWeb({
    roleId: roleId ?? "",
    ativo:
      role !== null &&
      role.status === "ao_vivo" &&
      role.compartilhando &&
      !nativo &&
      !pathname?.includes("/comboio"),
    intervaloMs: INTERVALO_ENVIO_WEB_MS,
    onRecusado: recarregar,
  });

  /** "Compartilhar"/"Iniciar localização" à mão: liga direto e mostra qualquer falha. */
  const compartilhar = useCallback(async () => {
    if (!role || iniciandoRef.current) return;
    iniciandoRef.current = true;
    setIniciando(true);
    gravarFlag(chaveParou(role.id), false);
    gravarFlag(chaveFinalizou(role.id), false);
    setFinalizadoId(null);
    tentando.current = role.id;
    setErro(null);
    const progresso: Progresso = { etapa: "inicio" };
    try {
      if (!role.souLider) {
        progresso.etapa = "consentimento";
        await roleAoVivoService.consentirLocalizacao(role.id, true).catch(() => undefined);
      }
      setNativo(await iniciarLocalizacaoDoRole(role.id, progresso));
    } catch (falha) {
      setErro(erroDaFalha(falha, progresso));
    } finally {
      iniciandoRef.current = false;
      setIniciando(false);
      recarregar();
    }
  }, [role, recarregar]);

  /**
   * Antes de "Iniciar rolê" com localização em tempo real no Android: a economia
   * de bateria corta o GPS com a tela apagada, então o rolê só começa sem ela.
   * Criar o rolê não passa por aqui. `false` = avisou e o rolê não deve iniciar.
   */
  const liberarInicioDoRole = useCallback(async (localizacaoAoVivo: boolean): Promise<boolean> => {
    if (!localizacaoAoVivo) return true;
    try {
      const adapter = await obterAdapterGps();
      if (!adapter.isNative() || !(await adapter.economiaAfetaGps?.())) return true;
    } catch {
      return true;
    }
    setErro({
      codigo: "economia_bateria",
      mensagem: "A economia de bateria desliga o GPS com a tela apagada.",
      dica: "Desative a economia e toque em Iniciar rolê de novo.",
    });
    return false;
  }, []);

  /** Parar à mão: desliga posição e gravação e não religa sozinho. */
  const parar = useCallback(async () => {
    if (!role || parando) return;
    setParando(true);
    gravarFlag(chaveParou(role.id), true);
    try {
      await comboioService.compartilhar(role.id, false).catch(() => undefined);
      if (!role.souLider) {
        await roleAoVivoService.consentirLocalizacao(role.id, false).catch(() => undefined);
      }
      const adapter = await obterAdapterGps();
      if (adapter.isNative()) {
        const sessao = await adapter.getSession();
        if (sessao?.roleId === role.id) {
          const resultado = await adapter.stop();
          await adapter.salvarResumoPendente({
            dados: { ...resultado.dados, publica: false },
          });
        }
      }
    } catch {
      /* o servidor já parou de receber; a sessão local fecha na próxima abertura */
    } finally {
      setParando(false);
      recarregar();
    }
  }, [role, parando, recarregar]);

  /**
   * Finalizar a participação (piloto) ou fechar a do líder ao encerrar: sai do
   * comboio, para a gravação do rolê, envia na hora e avisa com o resultado.
   */
  const finalizar = useCallback(async () => {
    if (!role || parando) return;
    const id = role.id;
    setParando(true);
    gravarFlag(chaveParou(id), true);
    gravarFlag(chaveFinalizou(id), true);
    setFinalizadoId(id);
    try {
      await comboioService.compartilhar(id, false).catch(() => undefined);
      if (!role.souLider) {
        await roleAoVivoService.consentirLocalizacao(id, false).catch(() => undefined);
      }
      const adapter = await obterAdapterGps();
      if (adapter.isNative()) {
        const resultado = await finalizarGravacaoDoRole(adapter, id, "finalizou");
        if (resultado) setGravado(resultado);
      }
    } catch {
      /* a sessão local fecha na próxima abertura */
    } finally {
      setParando(false);
      recarregar();
    }
  }, [role, parando, recarregar]);

  // O rolê saiu do ar (líder encerrou ou o horário fechou) com a gravação
  // dele ainda ligada neste celular: encerra, envia e avisa.
  useEffect(() => {
    if (!sincronizadoEm || verificandoFim.current) return;
    verificandoFim.current = true;
    void (async () => {
      try {
        const adapter = await obterAdapterGps();
        if (!adapter.isNative()) return;
        const sessao = await adapter.getSession();
        const id = sessao?.roleId;
        if (!id) return;
        if (role?.id === id && role.status === "ao_vivo") return;
        const central = await aoVivoService.buscar(id);
        if (central.status !== "encerrado") return;
        const resultado = await finalizarGravacaoDoRole(adapter, id, "encerrado");
        if (resultado) setGravado({ ...resultado, titulo: central.role.titulo });
      } catch {
        /* tenta de novo no próximo ciclo */
      } finally {
        verificandoFim.current = false;
      }
    })();
  }, [sincronizadoEm, role]);

  // Resumo que ficou no celular e subiu depois: o aviso passa a abrir a telemetria.
  useEffect(
    () =>
      onSyncResumo((resultado) => {
        if (resultado.tipo !== "ok") return;
        setGravado((atual) =>
          atual?.tipo === "pendente" && resultado.criado.roleId === atual.roleId
            ? { ...atual, tipo: "enviado", telemetriaId: resultado.criado.id }
            : atual,
        );
      }),
    [],
  );

  const fecharGravado = useCallback(() => setGravado(null), []);

  const limparErro = useCallback(() => setErro(null), []);

  const abrirAjustesEconomia = useCallback(async () => {
    setErro(null);
    const adapter = await obterAdapterGps();
    await adapter.abrirAjustesEconomia();
  }, []);

  const abrirAjustes = useCallback(async () => {
    setErro(null);
    const adapter = await obterAdapterGps();
    await adapter.abrirAjustes();
  }, []);

  return {
    role,
    compartilhar,
    liberarInicioDoRole,
    parar,
    finalizar,
    finalizou,
    gravado,
    fecharGravado,
    parando,
    iniciando,
    nativo,
    erro,
    limparErro,
    abrirAjustesEconomia,
    abrirAjustes,
  };
};
