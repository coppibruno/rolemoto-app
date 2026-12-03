"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type { RoleAoVivo } from "@/types/role";
import {
  CONFIRMAR_ENCERRAR,
  ERRO_CARREGAR,
  ERRO_ENCERRAR,
  ERRO_ROLE_NAO_ENCONTRADO,
  ERRO_SEM_ACESSO,
  INTERVALO_ATUALIZAR_MS,
} from "../constants";
import { aoVivoService } from "../services/ao-vivo.service";

export const useRoleAoVivo = (roleId: string) => {
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;

  const [dados, setDados] = useState<RoleAoVivo | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [encerrando, setEncerrando] = useState(false);
  const [ticket, setTicket] = useState(0);
  /** servidor − cliente, para o relógio não depender do relógio do celular. */
  const [desvioMs, setDesvioMs] = useState(0);
  const primeiraCarga = useRef(true);

  const recarregar = useCallback(() => setTicket((n) => n + 1), []);

  useEffect(() => {
    if (!uid) return;
    let cancelado = false;
    if (primeiraCarga.current) setCarregando(true);
    setErro(null);

    const carregar = async () => {
      try {
        const obtido = await aoVivoService.buscar(roleId);
        if (cancelado) return;
        setDados(obtido);
        const servidor = Date.parse(obtido.agora);
        if (!Number.isNaN(servidor)) setDesvioMs(servidor - Date.now());
      } catch (falha) {
        console.error(falha);
        if (cancelado) return;
        if (falha instanceof ApiError && falha.status === 401) {
          router.replace("/login");
          return;
        }
        if (falha instanceof ApiError && falha.status === 403) {
          setErro(ERRO_SEM_ACESSO);
          return;
        }
        if (falha instanceof ApiError && falha.status === 404) {
          setErro(ERRO_ROLE_NAO_ENCONTRADO);
          return;
        }
        setErro(falha instanceof ApiError ? falha.message : ERRO_CARREGAR);
      } finally {
        if (!cancelado) {
          primeiraCarga.current = false;
          setCarregando(false);
        }
      }
    };

    void carregar();
    return () => {
      cancelado = true;
    };
  }, [roleId, uid, router, ticket]);

  useEffect(() => {
    const id = window.setInterval(recarregar, INTERVALO_ATUALIZAR_MS);
    return () => window.clearInterval(id);
  }, [recarregar]);

  const [iniciando, setIniciando] = useState(false);
  const iniciar = useCallback(async () => {
    if (!dados || iniciando || !dados.souLider) return;
    if (!window.confirm(`Iniciar o rolê “${dados.role.titulo}” agora?`)) return;
    setIniciando(true);
    setErroAcao(null);
    try {
      await aoVivoService.iniciar(roleId);
      recarregar();
    } catch (falha) {
      setErroAcao(
        falha instanceof ApiError ? falha.message : "Não foi possível iniciar o rolê.",
      );
    } finally {
      setIniciando(false);
    }
  }, [dados, iniciando, roleId, recarregar]);

  const encerrar = useCallback(async (): Promise<boolean> => {
    if (!dados || encerrando || !dados.souLider) return false;
    if (!window.confirm(CONFIRMAR_ENCERRAR(dados.role.titulo))) return false;
    setEncerrando(true);
    setErroAcao(null);
    try {
      const resposta = await aoVivoService.encerrar(roleId);
      setDados((atual) =>
        atual
          ? {
              ...atual,
              status: resposta.status,
              role: {
                ...atual.role,
                encerradoEm: resposta.encerradoEm,
                fimAoVivo: resposta.encerradoEm,
              },
            }
          : atual,
      );
      return true;
    } catch (falha) {
      console.error(falha);
      setErroAcao(falha instanceof ApiError ? falha.message : ERRO_ENCERRAR);
      if (falha instanceof ApiError && falha.status === 409) recarregar();
      return false;
    } finally {
      setEncerrando(false);
    }
  }, [dados, encerrando, roleId, recarregar]);

  return {
    dados,
    carregando,
    erro,
    erroAcao,
    encerrando,
    iniciando,
    iniciar,
    desvioMs,
    recarregar,
    encerrar,
    voltar: () => router.push("/meus-roles"),
  };
};
