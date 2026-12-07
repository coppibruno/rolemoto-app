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
export type ErroLocalizacao = { codigo: string | null; mensagem: string };

export const useLogicaCompartilhamento = () => {
  const { role, sincronizadoEm, recarregar } = useEmAndamento();
  const pathname = usePathname();
  const [nativo, setNativo] = useState(false);
  const [parando, setParando] = useState(false);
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
    if (!role || !devido || tentando.current === role.id) return;
    tentando.current = role.id;
    const id = role.id;
    void (async () => {
      try {
        const adapter = await obterAdapterGps();
        setNativo(adapter.isNative());
        if (adapter.isNative()) {
          // Mesma validação da telemetria: economia de bateria corta o GPS.
          if (await adapter.economiaAfetaGps?.()) {
            throw new TelemetriaGpsErro(
              "economia_bateria",
              "A economia de bateria desliga o GPS com a tela apagada.",
            );
          }
          const sessao = await adapter.getSession();
          if (!sessao) await adapter.start({ roleId: id });
        }
        await comboioService.compartilhar(id, true);
        await adapter
          .definirContextoGravacao?.({ roleId: id, compartilhando: true })
          .catch(() => undefined);
      } catch (falha) {
        if (falha instanceof TelemetriaGpsErro) {
          // Não tenta de novo sozinho: avisa e espera o toque do usuário.
          setErro({ codigo: falha.codigo, mensagem: falha.message });
          recarregar();
          return;
        }
        // Sem rede: o banner oferece "Compartilhar" à mão.
      }
      recarregar();
      window.setTimeout(() => {
        if (tentando.current === id) tentando.current = null;
      }, 30_000);
    })();
  }, [role, devido, recarregar]);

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

  /** "Compartilhar" à mão (banner): pede permissão e liga. */
  const compartilhar = useCallback(async () => {
    if (!role) return;
    gravarFlag(chaveParou(role.id), false);
    gravarFlag(chaveFinalizou(role.id), false);
    setFinalizadoId(null);
    tentando.current = null;
    setErro(null);
    const adapter = await obterAdapterGps();
    if (adapter.isNative() && (await adapter.economiaAfetaGps?.())) {
      setErro({
        codigo: "economia_bateria",
        mensagem: "A economia de bateria desliga o GPS com a tela apagada.",
      });
      return;
    }
    const ok = (await adapter.pedirPermissoes?.()) ?? true;
    if (!ok) {
      setErro({
        codigo: "permissao_background",
        mensagem: "Precisamos da localização sempre para compartilhar com a tela apagada.",
      });
      return;
    }
    if (!role.souLider) {
      await roleAoVivoService.consentirLocalizacao(role.id, true).catch(() => undefined);
    }
    recarregar();
  }, [role, recarregar]);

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
    parar,
    finalizar,
    finalizou,
    gravado,
    fecharGravado,
    parando,
    nativo,
    erro,
    limparErro,
    abrirAjustesEconomia,
    abrirAjustes,
  };
};
