"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { comboioService } from "@/lib/comboio/comboio.service";
import { roleAoVivoService } from "@/lib/role-ao-vivo/role-ao-vivo.service";
import { obterAdapterGps } from "@/lib/telemetria/telemetria-gps.adapter";
import { useEnvioPosicaoWeb } from "@/app/(app)/roles/[id]/ao-vivo/comboio/hooks/useEnvioPosicaoWeb";
import { useEmAndamento } from "./EmAndamentoProvider";

const chaveParou = (roleId: string) => `rolemoto.loc.parou.${roleId}`;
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
 * SPEC 076 CR7 — regra do app: rolê meu `ao_vivo`, com localização ao vivo,
 * consentido e ainda sem compartilhar → inicia sozinho (gravação vinculada ao
 * rolê + posição para o comboio). Parar à mão não religa nesse rolê.
 */
export const useCompartilhamentoAoVivo = () => {
  const { role, recarregar } = useEmAndamento();
  const pathname = usePathname();
  const [nativo, setNativo] = useState(false);
  const [parando, setParando] = useState(false);
  const tentando = useRef<string | null>(null);

  const roleId = role?.id ?? null;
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
          const sessao = await adapter.getSession();
          if (!sessao) await adapter.start({ roleId: id });
        }
        await comboioService.compartilhar(id, true);
        await adapter
          .definirContextoGravacao?.({ roleId: id, compartilhando: true })
          .catch(() => undefined);
      } catch {
        // Sem permissão ou sem rede: o banner oferece "Compartilhar" à mão.
      } finally {
        recarregar();
        window.setTimeout(() => {
          if (tentando.current === id) tentando.current = null;
        }, 30_000);
      }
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
    tentando.current = null;
    const adapter = await obterAdapterGps();
    const ok = (await adapter.pedirPermissoes?.()) ?? true;
    if (!ok) return;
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

  return { role, compartilhar, parar, parando, nativo };
};
