"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import type {
  ComentarioPost,
  PaginaPost,
  RespostaCurtidaComentario,
} from "@/types/post-foto";

/** De onde vêm os comentários: foto (`/posts/:id`) ou item do Início (`/atividades/:id`). */
export type FonteComentarios = {
  listar: (cursor: string | null) => Promise<PaginaPost<ComentarioPost>>;
  comentar: (texto: string, respostaA: string | null) => Promise<ComentarioPost>;
  apagar: (comentarioId: string) => Promise<void>;
  curtir: (comentarioId: string, curtir: boolean) => Promise<RespostaCurtidaComentario>;
};

/** Comentário que está sendo respondido no campo. */
export type AlvoResposta = { id: string; apelido: string };

type Opcoes = {
  onMudarTotal?: (delta: number) => void;
  confirmarApagar?: boolean;
};

/**
 * Estado da conversa: lista (mais novo primeiro), envio, resposta e curtida.
 * `fonte` `null` = nada para carregar.
 */
export const useConversaComentarios = (
  fonte: FonteComentarios | null,
  { onMudarTotal, confirmarApagar = false }: Opcoes = {},
) => {
  const [itens, setItens] = useState<ComentarioPost[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(Boolean(fonte));
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [respondendo, setRespondendo] = useState<AlvoResposta | null>(null);
  const [focoPedido, setFocoPedido] = useState(0);
  /** Curtida em voo por comentário: evita toque duplo mandar duas requisições. */
  const curtindo = useRef(new Set<string>());

  const carregar = useCallback(async () => {
    if (!fonte) return;
    setCarregando(true);
    setErro(false);
    try {
      const pagina = await fonte.listar(null);
      setItens(pagina.itens);
      setCursor(pagina.proximoCursor);
    } catch {
      setErro(true);
      setItens([]);
    } finally {
      setCarregando(false);
    }
  }, [fonte]);

  useEffect(() => {
    setItens([]);
    setCursor(null);
    setRespondendo(null);
    void carregar();
  }, [carregar]);

  const carregarAnteriores = async () => {
    if (!fonte || !cursor || carregandoMais) return;
    setCarregandoMais(true);
    try {
      const pagina = await fonte.listar(cursor);
      setItens((atual) => {
        const vistos = new Set(atual.map((item) => item.id));
        return [...atual, ...pagina.itens.filter((item) => !vistos.has(item.id))];
      });
      setCursor(pagina.proximoCursor);
    } catch {
      setErro(true);
    } finally {
      setCarregandoMais(false);
    }
  };

  const enviar = async (texto: string): Promise<boolean> => {
    if (!fonte || !texto.trim() || enviando) return false;
    setEnviando(true);
    setErroEnvio(null);
    try {
      const novo = await fonte.comentar(texto, respondendo?.id ?? null);
      setItens((atual) => [novo, ...atual]);
      setRespondendo(null);
      onMudarTotal?.(1);
      return true;
    } catch (e) {
      setErroEnvio(e instanceof ApiError ? e.message : "Não foi possível comentar.");
      return false;
    } finally {
      setEnviando(false);
    }
  };

  const apagar = async (comentarioId: string) => {
    if (!fonte) return;
    if (confirmarApagar && !window.confirm("Apagar comentário?")) return;
    try {
      await fonte.apagar(comentarioId);
      setItens((atual) => atual.filter((item) => item.id !== comentarioId));
      if (respondendo?.id === comentarioId) setRespondendo(null);
      onMudarTotal?.(-1);
    } catch (e) {
      setErroEnvio(e instanceof ApiError ? e.message : "Não foi possível apagar o comentário.");
    }
  };

  const atualizar = (id: string, mudar: (c: ComentarioPost) => ComentarioPost) =>
    setItens((atual) => atual.map((c) => (c.id === id ? mudar(c) : c)));

  /** Otimista: o coração muda na hora e volta se a API recusar. */
  const alternarCurtida = async (comentarioId: string) => {
    if (!fonte || curtindo.current.has(comentarioId)) return;
    const alvo = itens.find((c) => c.id === comentarioId);
    if (!alvo) return;
    const antes = { curtido: Boolean(alvo.curtidoPorMim), total: alvo.totalCurtidas ?? 0 };
    const curtir = !antes.curtido;
    curtindo.current.add(comentarioId);
    atualizar(comentarioId, (c) => ({
      ...c,
      curtidoPorMim: curtir,
      totalCurtidas: Math.max(0, antes.total + (curtir ? 1 : -1)),
    }));
    try {
      const res = await fonte.curtir(comentarioId, curtir);
      atualizar(comentarioId, (c) => ({
        ...c,
        curtidoPorMim: res.curtido,
        totalCurtidas: res.totalCurtidas,
      }));
    } catch (e) {
      atualizar(comentarioId, (c) => ({
        ...c,
        curtidoPorMim: antes.curtido,
        totalCurtidas: antes.total,
      }));
      setErroEnvio(e instanceof ApiError ? e.message : "Não foi possível curtir o comentário.");
    } finally {
      curtindo.current.delete(comentarioId);
    }
  };

  /** Toque em "Responder": marca o alvo e leva o foco ao campo. */
  const responder = (comentario: ComentarioPost) => {
    setRespondendo({ id: comentario.id, apelido: comentario.autor.apelido });
    setErroEnvio(null);
    setFocoPedido((n) => n + 1);
  };

  return {
    itens,
    cursor,
    carregando,
    carregandoMais,
    erro,
    recarregar: carregar,
    carregarAnteriores,
    enviando,
    erroEnvio,
    enviar,
    apagar,
    alternarCurtida,
    respondendo,
    responder,
    cancelarResposta: () => setRespondendo(null),
    focoPedido,
  };
};
