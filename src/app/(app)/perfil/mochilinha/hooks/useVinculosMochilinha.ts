"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type {
  RelacaoMochilinha,
  VinculoMochilinhaItem,
} from "@/types/vinculo-mochilinha";
import { COPY_MOCHILINHA } from "../constants";
import { mochilinhaService } from "../services/mochilinha.service";

const mensagem = (erro: unknown): string =>
  erro instanceof ApiError ? erro.message : COPY_MOCHILINHA.erroAcao;

/** Estado da tela `/perfil/mochilinha`: lista, ações e recarga do perfil. */
export const useVinculosMochilinha = () => {
  const { recarregarPerfil } = useAuth();
  const [itens, setItens] = useState<VinculoMochilinhaItem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const resposta = await mochilinhaService.listar();
      setItens(resposta.itens);
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : COPY_MOCHILINHA.erroCarregar);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  /** Roda a ação, recarrega a lista e o perfil (selo do `CartaoPiloto`). */
  const executar = useCallback(
    async (chave: string, acao: () => Promise<unknown>, sucesso?: string) => {
      if (ocupado) return false;
      setOcupado(chave);
      setErro(null);
      setAviso(null);
      try {
        await acao();
        await carregar();
        void recarregarPerfil();
        if (sucesso) setAviso(sucesso);
        return true;
      } catch (e) {
        setErro(mensagem(e));
        return false;
      } finally {
        setOcupado(null);
      }
    },
    [ocupado, carregar, recarregarPerfil],
  );

  return {
    itens,
    carregando,
    erro,
    aviso,
    ocupado,
    decidir: (id: string, acao: "aceitar" | "recusar") =>
      executar(id, () => mochilinhaService.decidir(id, acao)),
    encerrar: (id: string) => executar(id, () => mochilinhaService.encerrar(id)),
    proporRelacao: (id: string, relacao: RelacaoMochilinha) =>
      executar(id, () => mochilinhaService.proporRelacao(id, relacao)),
    decidirRelacao: (id: string, acao: "aceitar" | "recusar") =>
      executar(id, () => mochilinhaService.decidirRelacao(id, acao)),
    pedir: (pilotoId: string, relacao: RelacaoMochilinha) =>
      executar(
        "pedido",
        () => mochilinhaService.pedir(pilotoId, relacao),
        COPY_MOCHILINHA.pedidoEnviado,
      ),
  };
};
