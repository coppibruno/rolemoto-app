"use client";

import { useEffect, useState } from "react";

/**
 * SPEC 088 Q17 — estado da gravação nativa para indicadores fora da tela
 * (banner do rolê em andamento). O adapter publica; quem mostra escuta.
 */
export type EstadoGravacao = {
  ativa: boolean;
  /** epoch ms; `null` = gravando. */
  pausadoEm: number | null;
  roleId: string | null;
};

const CHAVE = "rolemoto.gravacao.estado";
const EVENTO = "rolemoto:gravacao";
const PARADO: EstadoGravacao = { ativa: false, pausadoEm: null, roleId: null };

export const lerEstadoGravacao = (): EstadoGravacao => {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return PARADO;
    const o = JSON.parse(bruto) as Partial<EstadoGravacao>;
    return {
      ativa: o.ativa === true,
      pausadoEm: typeof o.pausadoEm === "number" ? o.pausadoEm : null,
      roleId: typeof o.roleId === "string" ? o.roleId : null,
    };
  } catch {
    return PARADO;
  }
};

export const publicarEstadoGravacao = (estado: EstadoGravacao | null) => {
  try {
    if (!estado?.ativa) localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, JSON.stringify(estado));
    window.dispatchEvent(new Event(EVENTO));
  } catch {
    /* storage indisponível: o banner segue como "gravando" */
  }
};

export const useEstadoGravacao = (): EstadoGravacao => {
  const [estado, setEstado] = useState<EstadoGravacao>(PARADO);
  useEffect(() => {
    const atualizar = () => setEstado(lerEstadoGravacao());
    atualizar();
    window.addEventListener(EVENTO, atualizar);
    window.addEventListener("storage", atualizar);
    return () => {
      window.removeEventListener(EVENTO, atualizar);
      window.removeEventListener("storage", atualizar);
    };
  }, []);
  return estado;
};
