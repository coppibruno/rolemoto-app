"use client";

import { useCallback, useEffect, useState } from "react";
import { LIMITE_AVISO_COMBOIO_MS, comLimite } from "@/lib/com-limite";
import { ApiError } from "@/lib/api";
import { comboioService } from "@/lib/comboio/comboio.service";
import { aoVivoService } from "../../roles/[id]/ao-vivo/services/ao-vivo.service";
import { COPY_VINCULO_ROLE } from "../constants";

export type VinculoRole = {
  roleId: string;
  titulo: string;
  /** `config/comboio.ativo`. */
  comboio: boolean;
};

const roleIdDaUrl = (): string | null => {
  if (typeof window === "undefined") return null;
  const valor = new URLSearchParams(window.location.search).get("roleId")?.trim();
  return valor || null;
};

type Contexto = (ctx: { roleId?: string | null; compartilhando?: boolean }) => Promise<void>;

/**
 * SPEC 072 CB1/CB8 — `/gravar-role?roleId=`: com o rolê ao vivo e o usuário
 * participando, oferece "Gravar este rolê" e o interruptor do comboio.
 * `sessaoRoleId` vem da sessão em curso (tela reaberta durante a gravação).
 * `roleIdAoVivo` é o rolê do banner "Ao vivo": quem abre a gravação por Atalhos
 * também grava vinculado, senão o resumo do rolê dizia que ninguém gravou.
 */
export const useVinculoRole = (
  sessaoRoleId: string | null,
  roleIdAoVivo: string | null = null,
) => {
  const [vinculo, setVinculo] = useState<VinculoRole | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [gravarVinculado, setGravarVinculado] = useState(true);
  const [compartilhar, setCompartilhar] = useState(false);
  const [alterando, setAlterando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const roleIdUrl = roleIdDaUrl();
  const roleId = sessaoRoleId ?? roleIdUrl ?? roleIdAoVivo;
  // Só avisa "fora do ao vivo" quando o piloto pediu esse rolê (sessão ou URL).
  const pedidoExplicito = sessaoRoleId !== null || roleIdUrl !== null;

  useEffect(() => {
    if (!roleId) {
      setVinculo(null);
      return;
    }
    let cancelado = false;
    const carregar = async () => {
      try {
        const dados = await aoVivoService.buscar(roleId);
        if (cancelado) return;
        if (dados.status !== "ao_vivo") {
          setVinculo(null);
          setAviso(pedidoExplicito ? COPY_VINCULO_ROLE.foraDoAoVivo : null);
          return;
        }
        setAviso(null);
        setVinculo({ roleId, titulo: dados.role.titulo, comboio: dados.flags.comboio });
        if (dados.flags.comboio) {
          const comboio = await comboioService.buscar(roleId).catch(() => null);
          if (!cancelado && comboio) setCompartilhar(comboio.eu.compartilhando);
        }
      } catch (falha) {
        if (cancelado) return;
        setVinculo(null);
        // 403 (não participa) ou 404: segue como gravação avulsa, sem alarde.
        if (!(falha instanceof ApiError)) setAviso(null);
      }
    };
    void carregar();
    return () => {
      cancelado = true;
    };
  }, [roleId, pedidoExplicito]);

  /** roleId a mandar no `start()` (null = avulsa). */
  const roleIdParaGravar = vinculo && gravarVinculado ? vinculo.roleId : null;

  const ligarNoServidor = useCallback(
    async (ativo: boolean, definirContexto: Contexto): Promise<boolean> => {
      if (!vinculo) return false;
      setErro(null);
      setAlterando(true);
      try {
        await comboioService.compartilhar(vinculo.roleId, ativo);
        setCompartilhar(ativo);
        await definirContexto({ roleId: vinculo.roleId, compartilhando: ativo });
        return true;
      } catch {
        setErro(COPY_VINCULO_ROLE.erroCompartilhar);
        if (ativo) setCompartilhar(false);
        return false;
      } finally {
        setAlterando(false);
      }
    },
    [vinculo],
  );

  /** Logo depois do `start()` vinculado. */
  const aoIniciar = useCallback(
    async (definirContexto: Contexto) => {
      if (!vinculo || !gravarVinculado) return;
      if (vinculo.comboio && compartilhar) {
        await ligarNoServidor(true, definirContexto);
        return;
      }
      await definirContexto({ roleId: vinculo.roleId, compartilhando: false });
    },
    [compartilhar, gravarVinculado, ligarNoServidor, vinculo],
  );

  /** Interruptor: antes de gravar só marca; gravando liga/desliga no servidor. */
  const alternarCompartilhar = useCallback(
    async (ativo: boolean, gravando: boolean, definirContexto: Contexto) => {
      if (!gravando) {
        setCompartilhar(ativo);
        return;
      }
      await ligarNoServidor(ativo, definirContexto);
    },
    [ligarNoServidor],
  );

  /** Encerrar a gravação para o compartilhamento (best-effort). */
  const aoEncerrar = useCallback(async () => {
    if (!vinculo || !compartilhar) return;
    try {
      await comLimite(comboioService.compartilhar(vinculo.roleId, false), LIMITE_AVISO_COMBOIO_MS);
    } catch {
      /* a presença vira "sem sinal" e some no fim do rolê */
    }
    setCompartilhar(false);
  }, [compartilhar, vinculo]);

  return {
    vinculo,
    aviso,
    gravarVinculado,
    setGravarVinculado,
    compartilhar,
    alterando,
    erro,
    roleIdParaGravar,
    aoIniciar,
    alternarCompartilhar,
    aoEncerrar,
  };
};
