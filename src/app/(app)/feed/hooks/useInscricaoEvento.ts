"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import type { AcessoEvento, ParticipacaoEvento, SituacaoEvento } from "@/types/evento";
import {
  CONFIRMA_CANCELAR_INSCRICAO,
  CONFIRMA_CANCELAR_PEDIDO,
  ERRO_CANCELAR_INSCRICAO,
  ERRO_INSCRICAO_GENERICO,
  ERRO_LINK_INGRESSO,
  TOAST_INSCRICAO_MS,
  TOAST_INSCRICAO_OK,
  TOAST_PEDIDO_OK,
} from "../constants";
import { inscricaoEventoService } from "../services/inscricao-evento.service";

type EventoInscricao = {
  id: string;
  acesso: AcessoEvento;
  linkIngresso: string | null;
  inscrito: boolean;
  participacao?: ParticipacaoEvento;
  situacao?: SituacaoEvento;
  /** Chamado quando a situação muda (o detalhe recarrega e revela horário/local). */
  onMudou?: () => void;
};

const situacaoInicial = (evento: EventoInscricao): SituacaoEvento =>
  evento.inscrito ? "inscrito" : evento.situacao ?? "entrar";

/** O que volta a valer depois de cancelar (inscrição ou pedido). */
const acaoBase = (evento: EventoInscricao): SituacaoEvento => {
  if (evento.situacao === "entrar" || evento.situacao === "pedir" || evento.situacao === "bloqueado") {
    return evento.situacao;
  }
  return !evento.participacao || evento.participacao === "aberto" ? "entrar" : "pedir";
};

/**
 * Inscrição em evento. Em evento com ingresso, comprar (abre o link do
 * organizador) e confirmar presença ("Já tenho ingresso") são ações
 * separadas: abrir o link não inscreve ninguém. Em evento fechado ou
 * "membros + pedidos", quem é de fora envia um pedido (fica "pendente").
 */
export const useInscricaoEvento = (evento: EventoInscricao) => {
  const [situacao, setSituacao] = useState<SituacaoEvento>(situacaoInicial(evento));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const { onMudou } = evento;

  useEffect(() => {
    setSituacao(situacaoInicial(evento));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evento.id, evento.inscrito, evento.situacao]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), TOAST_INSCRICAO_MS);
    return () => window.clearTimeout(id);
  }, [toast]);

  const abrirLinkIngresso = useCallback(() => {
    if (!evento.linkIngresso) {
      setErro(ERRO_LINK_INGRESSO);
      return;
    }
    window.open(evento.linkIngresso, "_blank", "noopener,noreferrer");
  }, [evento.linkIngresso]);

  const inscrever = useCallback(async () => {
    if (enviando || situacao === "inscrito" || situacao === "pendente") return;
    setEnviando(true);
    setErro(null);
    try {
      const resposta = await inscricaoEventoService.inscrever(evento.id);
      if (resposta && "pedido" in resposta) {
        setSituacao("pendente");
        setToast(TOAST_PEDIDO_OK);
      } else {
        setSituacao("inscrito");
        setToast(TOAST_INSCRICAO_OK);
      }
      onMudou?.();
    } catch (e) {
      const mensagem =
        e instanceof ApiError ? e.message : ERRO_INSCRICAO_GENERICO;
      setErro(mensagem);
    } finally {
      setEnviando(false);
    }
  }, [enviando, situacao, evento.id, onMudou]);

  const cancelar = useCallback(async () => {
    if (enviando || (situacao !== "inscrito" && situacao !== "pendente")) return;
    const pergunta = situacao === "pendente" ? CONFIRMA_CANCELAR_PEDIDO : CONFIRMA_CANCELAR_INSCRICAO;
    if (!window.confirm(pergunta)) return;
    setEnviando(true);
    setErro(null);
    try {
      await inscricaoEventoService.cancelar(evento.id);
      setSituacao(acaoBase(evento));
      onMudou?.();
    } catch (e) {
      const mensagem =
        e instanceof ApiError ? e.message : ERRO_CANCELAR_INSCRICAO;
      setErro(mensagem);
    } finally {
      setEnviando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enviando, situacao, evento.id, evento.situacao, evento.participacao, onMudou]);

  return {
    situacao,
    inscrito: situacao === "inscrito",
    enviando,
    erro,
    toast,
    inscrever,
    cancelar,
    abrirLinkIngresso,
  };
};
