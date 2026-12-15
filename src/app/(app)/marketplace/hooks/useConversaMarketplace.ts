"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { avisarNaoLidasMudaram } from "@/lib/eventos-mensagens";
import { comprimirFoto, uploadFotoConversa } from "@/lib/marketplace/fotos";
import type { ConversaMarketplace, MensagemMarketplace } from "@/types/marketplace";
import { marketplaceService } from "../services/marketplace.service";

const POLLING_MS = 5_000;

const juntar = (atuais: MensagemMarketplace[], novas: MensagemMarketplace[]) => {
  const porId = new Map(atuais.map((m) => [m.id, m]));
  for (const m of novas) porId.set(m.id, m);
  return [...porId.values()].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
};

/** Conversa do marketplace: polling de 5 s com a tela visível (Q25). */
export const useConversaMarketplace = (conversaId: string) => {
  const { firebaseUser } = useAuth();
  const [conversa, setConversa] = useState<ConversaMarketplace | null>(null);
  const [mensagens, setMensagens] = useState<MensagemMarketplace[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const ultimaRef = useRef<string | null>(null);

  useEffect(() => {
    ultimaRef.current = mensagens[mensagens.length - 1]?.criadoEm ?? null;
  }, [mensagens]);

  const carregarCabecalho = useCallback(async () => {
    const r = await marketplaceService.conversa(conversaId);
    setConversa(r.conversa);
  }, [conversaId]);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const [, r] = await Promise.all([carregarCabecalho(), marketplaceService.mensagens(conversaId)]);
      setMensagens(r.mensagens);
      setCursor(r.proximoCursor);
      setErro(null);
      avisarNaoLidasMudaram();
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível abrir a conversa.");
    } finally {
      setCarregando(false);
    }
  }, [conversaId, carregarCabecalho]);

  const buscarNovas = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const r = await marketplaceService.mensagens(conversaId, { depois: ultimaRef.current });
      if (r.mensagens.length > 0) {
        setMensagens((atual) => juntar(atual, r.mensagens));
        // Mensagem de sistema pode ter mudado o estado do anúncio ou o bloqueio.
        await carregarCabecalho();
      } else {
        setConversa((c) => (c ? { ...c, anuncio: r.anuncio } : c));
      }
    } catch {
      // Polling silencioso.
    }
  }, [conversaId, carregarCabecalho]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    const id = window.setInterval(() => void buscarNovas(), POLLING_MS);
    const aoVoltar = () => void buscarNovas();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [buscarNovas]);

  const carregarAntigas = async () => {
    if (!cursor) return;
    try {
      const r = await marketplaceService.mensagens(conversaId, { cursor });
      setMensagens((atual) => juntar(r.mensagens, atual));
      setCursor(r.proximoCursor);
    } catch {
      // Mantém o que já tem.
    }
  };

  const enviar = async (conteudo: { texto?: string; arquivo?: File }): Promise<boolean> => {
    const uid = firebaseUser?.uid;
    if (!uid || enviando) return false;
    setEnviando(true);
    setErroEnvio(null);
    try {
      let corpo: { texto?: string; foto?: { url: string; path: string } };
      if (conteudo.arquivo) {
        const comprimida = await comprimirFoto(conteudo.arquivo);
        corpo = { foto: await uploadFotoConversa(conversaId, uid, comprimida) };
      } else {
        corpo = { texto: conteudo.texto?.trim() };
      }
      const r = await marketplaceService.enviar(conversaId, corpo);
      setMensagens((atual) => juntar(atual, [r.mensagem]));
      return true;
    } catch (e) {
      setErroEnvio(e instanceof ApiError ? e.message : "Não foi possível enviar.");
      return false;
    } finally {
      setEnviando(false);
    }
  };

  return {
    conversa,
    mensagens,
    carregando,
    erro,
    enviando,
    erroEnvio,
    temAntigas: cursor !== null,
    carregarAntigas,
    enviar,
    recarregar: carregar,
    recarregarCabecalho: carregarCabecalho,
  };
};
