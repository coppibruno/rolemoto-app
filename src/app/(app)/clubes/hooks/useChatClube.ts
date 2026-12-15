"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { avisarNaoLidasMudaram, ouvirPushRecebido } from "@/lib/eventos-mensagens";
import type { EstadoChatClube, MensagemClube } from "@/types/motoclube";
import { motoclubeService } from "@/app/(app)/motoclubes/services/motoclube.service";
import { clubeChatService } from "../services/clube-chat.service";

const INTERVALO_MS = 8000;

/** Junta a página mais recente às mensagens já na tela (mais antigas primeiro). */
export const juntarMensagens = (
  atuais: MensagemClube[],
  recentes: MensagemClube[],
): MensagemClube[] => {
  const porId = new Map(atuais.map((m) => [m.id, m]));
  for (const m of recentes) porId.set(m.id, m);
  return [...porId.values()].sort((a, b) => a.criadaEm.localeCompare(b.criadaEm));
};

/** SPEC 086 §7.6 — consulta periódica (como `useConversa`): intervalo, foco e push. */
export const useChatClube = (clubeId: string) => {
  const [estado, setEstado] = useState<EstadoChatClube | null>(null);
  const [mensagens, setMensagens] = useState<MensagemClube[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [carregandoAntigas, setCarregandoAntigas] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const ultimaVista = useRef<string | null>(null);

  const marcarLido = useCallback(
    (lista: MensagemClube[]) => {
      const nova = lista[lista.length - 1]?.id ?? null;
      if (!nova || nova === ultimaVista.current) return;
      ultimaVista.current = nova;
      void clubeChatService
        .lido(clubeId)
        .then(() => avisarNaoLidasMudaram())
        .catch(() => undefined);
    },
    [clubeId],
  );

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [e, pagina] = await Promise.all([
        clubeChatService.estado(clubeId),
        clubeChatService.mensagens(clubeId),
      ]);
      const ordenadas = [...pagina.itens].reverse();
      setEstado(e);
      setMensagens(ordenadas);
      setCursor(pagina.proximoCursor);
      marcarLido(ordenadas);
    } catch (falha) {
      setErro(
        falha instanceof ApiError && falha.status === 403
          ? "Só membros do clube acessam o chat."
          : falha instanceof ApiError && falha.status === 404
            ? "Clube não encontrado."
            : "Não deu para carregar o chat.",
      );
    } finally {
      setCarregando(false);
    }
  }, [clubeId, marcarLido]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const puxarRecentes = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    void Promise.all([clubeChatService.estado(clubeId), clubeChatService.mensagens(clubeId)])
      .then(([e, pagina]) => {
        setEstado(e);
        const recentes = [...pagina.itens].reverse();
        setMensagens((atuais) => {
          const juntas = juntarMensagens(atuais, recentes);
          // Apagadas mudam no servidor: a página recente manda no que ela traz.
          const ids = new Set(recentes.map((m) => m.id));
          const antigaDe = recentes[0]?.criadaEm ?? "";
          const sobra = juntas.filter((m) => ids.has(m.id) || m.criadaEm < antigaDe);
          marcarLido(sobra);
          return sobra;
        });
      })
      .catch(() => undefined);
  }, [clubeId, marcarLido]);

  useEffect(() => {
    const id = window.setInterval(puxarRecentes, INTERVALO_MS);
    document.addEventListener("visibilitychange", puxarRecentes);
    window.addEventListener("focus", puxarRecentes);
    const pararPush = ouvirPushRecebido(puxarRecentes);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", puxarRecentes);
      window.removeEventListener("focus", puxarRecentes);
      pararPush();
    };
  }, [puxarRecentes]);

  const carregarAntigas = async (): Promise<void> => {
    if (!cursor || carregandoAntigas) return;
    setCarregandoAntigas(true);
    try {
      const pagina = await clubeChatService.mensagens(clubeId, cursor);
      setMensagens((atuais) => juntarMensagens(atuais, [...pagina.itens].reverse()));
      setCursor(pagina.proximoCursor);
    } catch {
      setErro("Não deu para carregar o chat.");
    } finally {
      setCarregandoAntigas(false);
    }
  };

  const enviar = async (
    tipo: "normal" | "aviso",
    texto: string,
    anexo?: { tipo: "role" | "evento"; id: string },
  ): Promise<boolean> => {
    const limpo = texto.trim();
    if (!limpo || enviando) return false;
    setEnviando(true);
    setErroEnvio(null);
    try {
      await clubeChatService.enviar(clubeId, { tipo, texto: limpo, ...(anexo ? { anexo } : {}) });
      const pagina = await clubeChatService.mensagens(clubeId);
      const recentes = [...pagina.itens].reverse();
      setMensagens((atuais) => juntarMensagens(atuais, recentes));
      setEstado(await clubeChatService.estado(clubeId));
      return true;
    } catch (falha) {
      setErroEnvio(falha instanceof ApiError ? falha.message : "Não deu para enviar.");
      return false;
    } finally {
      setEnviando(false);
    }
  };

  const apagar = async (id: string): Promise<void> => {
    await clubeChatService.apagar(clubeId, id);
    setMensagens((atuais) =>
      atuais.map((m) => (m.id === id ? { ...m, apagada: true, texto: "", anexo: null } : m)),
    );
    setEstado(await clubeChatService.estado(clubeId));
  };

  const confirmarCiente = async (id: string): Promise<void> => {
    setMensagens((atuais) => atuais.map((m) => (m.id === id ? { ...m, cienteEu: true } : m)));
    try {
      await clubeChatService.ciente(clubeId, id);
    } catch {
      setMensagens((atuais) => atuais.map((m) => (m.id === id ? { ...m, cienteEu: false } : m)));
    }
  };

  const silenciar = async (silenciado: boolean): Promise<void> => {
    await clubeChatService.silenciar(clubeId, silenciado);
    setEstado((e) => (e ? { ...e, silenciado } : e));
  };

  /** Só o líder (PATCH do clube); recarrega o estado para refletir o novo `podeEscrever`. */
  const definirChatAberto = async (aberto: boolean): Promise<void> => {
    const slug = estado?.clube.slug;
    if (!slug) return;
    await motoclubeService.editar(slug, { chatAberto: aberto });
    setEstado(await clubeChatService.estado(clubeId));
  };

  return {
    definirChatAberto,
    estado,
    mensagens,
    carregando,
    carregandoAntigas,
    temAntigas: Boolean(cursor),
    erro,
    enviando,
    erroEnvio,
    recarregar: carregar,
    carregarAntigas,
    enviar,
    apagar,
    confirmarCiente,
    silenciar,
  };
};
