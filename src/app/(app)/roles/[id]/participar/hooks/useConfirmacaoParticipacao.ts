"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { auth } from "@/lib/firebase";
import type { RoleDetalhe, UsuarioRole } from "@/types/role";
import { ERRO_CANCELAR, ERRO_GENERICO, ERRO_ROLE_NAO_ENCONTRADO } from "../constants";
import { entraAoAbrir } from "../entrada-automatica";
import { participacaoService } from "../services/participacao.service";
import { rolesService } from "@/app/(app)/criar-role/services/roles.service";
import { confirmCancelarRole, ERRO_CANCELAR_ROLE } from "@/app/(app)/meus-roles/constants";
import type { EstadoSheet } from "../types";

const derivarEstado = (pedido: UsuarioRole): EstadoSheet => {
  if (pedido.recusadoEm) return "recusado";
  if (pedido.aceito) return "confirmado";
  return "aguardando";
};

export const useConfirmacaoParticipacao = (roleId: string) => {
  const router = useRouter();
  const { firebaseUser, usuario, loading } = useAuth();
  const uid = firebaseUser?.uid;
  const admin = usuario?.admin === true;

  const [carregando, setCarregando] = useState(true);
  const [cancelando, setCancelando] = useState(false);
  const [pedindoVaga, setPedindoVaga] = useState(false);
  const [detalhe, setDetalhe] = useState<RoleDetalhe | null>(null);
  const [estado, setEstado] = useState<EstadoSheet | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  useEffect(() => {
    if (!uid || loading) return;

    let cancelado = false;
    setCarregando(true);
    setErro(null);
    setErroAcao(null);

    const carregar = async () => {
      try {
        // Veio do toque em Entrar: o pedido já saiu, aqui só mostra o resultado.
        // Se ele falhou, segue o caminho normal, que tenta de novo e explica o erro.
        const doToque = await participacaoService.pedidoDoToque(roleId)?.catch(() => null);
        if (cancelado) return;

        const obtido = await participacaoService.buscarDetalhe(roleId);
        if (doToque && !cancelado) {
          setDetalhe({ ...obtido, minhaParticipacao: doToque });
          setEstado(derivarEstado(doToque));
          return;
        }
        if (cancelado) {
          // Tocou em Entrar e saiu antes da resposta: a entrada vale mesmo assim.
          if (auth.currentUser?.uid === uid && entraAoAbrir(obtido, { uid, admin })) {
            await participacaoService.solicitar(roleId);
          }
          return;
        }

        // SPEC 078: rolê exclusivo do clube visto por quem é de fora.
        const exclusivo = (obtido as { exclusivoMotoclube?: { sigla: string } }).exclusivoMotoclube;
        if (exclusivo) {
          setErro(`Rolê exclusivo do ${exclusivo.sigla}. Só membros do clube participam.`);
          return;
        }

        if (obtido.criadorId === uid) {
          router.replace(`/roles/${roleId}/gerenciar`);
          return;
        }

        // Quem já está no comboio quer o detalhe (rota, quem vai, compartilhar), não a tela de
        // "solicitação enviada": vai para a página do rolê. Pedido pendente ou recusado continua
        // aqui porque é onde dá para cancelar o pedido.
        const minha = obtido.minhaParticipacao;
        if (minha?.aceito && !minha.recusadoEm) {
          router.replace(`/r/${roleId}`);
          return;
        }

        if (obtido.minhaParticipacao) {
          setDetalhe(obtido);
          setEstado(derivarEstado(obtido.minhaParticipacao));
          return;
        }

        if (admin) {
          setDetalhe(obtido);
          setEstado("admin");
          return;
        }

        try {
          const pedido = await participacaoService.solicitar(roleId);
          if (cancelado) return;
          // Entrou direto (rolê aberto): a contagem já inclui a própria pessoa.
          const entrouDireto = pedido.aceito && !pedido.recusadoEm;
          setDetalhe({
            ...obtido,
            minhaParticipacao: pedido,
            participantes: entrouDireto
              ? { ...obtido.participantes, confirmados: obtido.participantes.confirmados + 1 }
              : obtido.participantes,
          });
          setEstado(derivarEstado(pedido));
        } catch (falha) {
          if (cancelado) return;
          if (falha instanceof ApiError && falha.status === 403) {
            router.replace(`/roles/${roleId}/gerenciar`);
            return;
          }
          if (falha instanceof ApiError && falha.status === 409) {
            const atual = await participacaoService.buscarDetalhe(roleId);
            if (cancelado) return;
            setDetalhe(atual);
            setEstado(
              atual.minhaParticipacao
                ? derivarEstado(atual.minhaParticipacao)
                : "recusado"
            );
            return;
          }
          throw falha;
        }
      } catch (falha) {
        console.error(falha);
        if (cancelado) return;
        if (falha instanceof ApiError && falha.status === 401) {
          router.replace("/login");
          return;
        }
        if (falha instanceof ApiError && falha.status === 404) {
          setErro(ERRO_ROLE_NAO_ENCONTRADO);
          return;
        }
        setErro(falha instanceof ApiError ? falha.message : ERRO_GENERICO);
      } finally {
        if (!cancelado) setCarregando(false);
      }
    };

    void carregar();
    return () => {
      cancelado = true;
    };
  }, [admin, loading, roleId, uid, router]);

  const voltarAoFeed = useCallback(() => {
    router.push("/explorar");
  }, [router]);

  const cancelarPedido = useCallback(async () => {
    if (!detalhe || cancelando) return;
    const ok = window.confirm(
      `Deseja realmente cancelar a solicitação para o rolê ${detalhe.titulo}?`
    );
    if (!ok) return;

    setCancelando(true);
    setErroAcao(null);
    try {
      await participacaoService.cancelar(roleId);
      router.push("/explorar");
    } catch (erro) {
      console.error(erro);
      setErroAcao(ERRO_CANCELAR);
      setCancelando(false);
    }
  }, [cancelando, detalhe, roleId, router]);

  const pedirVaga = useCallback(async () => {
    if (!detalhe || cancelando || pedindoVaga || estado !== "admin") return;
    setPedindoVaga(true);
    setErroAcao(null);
    try {
      const pedido = await participacaoService.solicitar(roleId);
      if (pedido.aceito && !pedido.recusadoEm) {
        router.replace(`/r/${roleId}`);
        return;
      }
      setDetalhe({ ...detalhe, minhaParticipacao: pedido });
      setEstado(derivarEstado(pedido));
    } catch (falha) {
      setErroAcao(falha instanceof ApiError ? falha.message : ERRO_GENERICO);
    } finally {
      setPedindoVaga(false);
    }
  }, [cancelando, detalhe, estado, pedindoVaga, roleId, router]);

  const cancelarRole = useCallback(async () => {
    if (!detalhe || cancelando || pedindoVaga) return;
    const confirmados = detalhe.participantes.confirmados;
    if (!window.confirm(confirmCancelarRole(detalhe.titulo, confirmados))) {
      return;
    }

    setCancelando(true);
    setErroAcao(null);
    try {
      // DELETE /roles/:id — backend notifica só confirmados (aceito === true).
      await rolesService.excluir(roleId);
      router.push(detalhe.criadorId === uid ? "/meus-roles" : "/");
    } catch (falha) {
      console.error(falha);
      setErroAcao(
        falha instanceof ApiError ? falha.message : ERRO_CANCELAR_ROLE,
      );
      setCancelando(false);
    }
  }, [cancelando, detalhe, pedindoVaga, roleId, router, uid]);

  return {
    carregando,
    cancelando,
    pedindoVaga,
    detalhe,
    estado,
    erro,
    erroAcao,
    voltarAoFeed,
    cancelarPedido,
    cancelarRole,
    pedirVaga,
  };
};
