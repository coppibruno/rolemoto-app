"use client";

import { useEffect, useState } from "react";
import { aoVivoService } from "@/app/(app)/roles/[id]/ao-vivo/services/ao-vivo.service";
import { BotaoSos } from "./BotaoSos";
import { FaixaSos } from "./FaixaSos";
import { useSosAbertos } from "./useSosAbertos";

const roleIdDaUrl = (): string | null => {
  if (typeof window === "undefined") return null;
  const valor = new URLSearchParams(window.location.search).get("roleId")?.trim();
  return valor || null;
};

/**
 * SPEC 073 (SOS6/SOS8) — no painel de gravação, quando a gravação está vinculada a um
 * rolê (`/gravar-role?roleId=`) ao vivo com o SOS ligado: faixa de SOS aberto + atalho.
 * Lê o `roleId` da URL sozinho para não depender do fluxo de gravação.
 */
export const AtalhoSosGravacao = () => {
  const [roleId, setRoleId] = useState<string | null>(null);
  const [ativo, setAtivo] = useState(false);

  useEffect(() => {
    const id = roleIdDaUrl();
    setRoleId(id);
    if (!id) return;
    let cancelado = false;
    aoVivoService
      .buscar(id)
      .then((dados) => {
        if (!cancelado) setAtivo(dados.status === "ao_vivo" && dados.flags.sos);
      })
      .catch(() => {
        if (!cancelado) setAtivo(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const { abertos } = useSosAbertos(roleId, ativo);

  if (!roleId || !ativo) return null;
  return (
    <>
      <FaixaSos abertos={abertos} />
      <BotaoSos roleId={roleId} variante="compacto" />
    </>
  );
};
