"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { auth } from "@/lib/firebase";
import { CHAVE_ESTADO_BASE, chaveDaConta } from "./chaves-gravacao";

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

/** SPEC 091 AP1: a chave leva o uid, para outra conta não ver o banner de quem gravou. */
const chaveDe = (uid: string | null | undefined) => chaveDaConta(CHAVE_ESTADO_BASE, uid);
const uidAtual = () => auth.currentUser?.uid ?? null;
const EVENTO = "rolemoto:gravacao";
const PARADO: EstadoGravacao = { ativa: false, pausadoEm: null, roleId: null };

export const lerEstadoGravacao = (uid: string | null = uidAtual()): EstadoGravacao => {
  try {
    const bruto = localStorage.getItem(chaveDe(uid));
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
    const chave = chaveDe(uidAtual());
    if (!estado?.ativa) localStorage.removeItem(chave);
    else localStorage.setItem(chave, JSON.stringify(estado));
    window.dispatchEvent(new Event(EVENTO));
  } catch {
    /* storage indisponível: o banner segue como "gravando" */
  }
};

export const useEstadoGravacao = (): EstadoGravacao => {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid ?? null;
  const [estado, setEstado] = useState<EstadoGravacao>(PARADO);
  useEffect(() => {
    const atualizar = () => setEstado(lerEstadoGravacao(uid));
    atualizar();
    window.addEventListener(EVENTO, atualizar);
    window.addEventListener("storage", atualizar);
    return () => {
      window.removeEventListener(EVENTO, atualizar);
      window.removeEventListener("storage", atualizar);
    };
  }, [uid]);
  return estado;
};
