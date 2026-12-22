"use client";

import { useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { ERRO_FORA_DO_SUL } from "@/lib/regiao-sul";
import { eventosService, type RascunhoFlyer } from "../services/eventos.service";

export type EstadoLeituraFlyer = "ocioso" | "lendo" | "lido" | "falhou";

const MSG_FALHOU = "Não consegui ler o flyer. Preencha à mão.";

type Params = {
  /** Sobe a imagem escolhida e devolve a URL (reaproveitada no Publicar). */
  subir: (file: File) => Promise<string>;
  /** Preenche só o que está vazio e devolve os rótulos dos campos preenchidos. */
  aplicar: (rascunho: RascunhoFlyer) => string[];
};

/**
 * SPEC 091 AP10 — lê o flyer, devolve um rascunho e nunca publica.
 * Falha, cota ou demora (20 s) deixam o formulário como está, com o aviso.
 */
export const useLerFlyer = ({ subir, aplicar }: Params) => {
  const [estado, setEstado] = useState<EstadoLeituraFlyer>("ocioso");
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [conferir, setConferir] = useState<string[]>([]);
  const [foraDoSul, setForaDoSul] = useState(false);
  const [legenda, setLegenda] = useState("");
  const leituraIdRef = useRef<string | null>(null);
  const preenchidosRef = useRef<Record<string, string>>({});
  const urlRef = useRef<string | null>(null);
  const arquivoRef = useRef<File | null>(null);

  const executar = async (file: File) => {
    setEstado("lendo");
    setMensagem(null);
    setForaDoSul(false);
    try {
      const url = urlRef.current && arquivoRef.current === file ? urlRef.current : await subir(file);
      urlRef.current = url;
      arquivoRef.current = file;
      const r = await eventosService.lerFlyer({
        imagemUrl: url,
        legenda: legenda.trim() || undefined,
      });
      leituraIdRef.current = r.leituraId;
      setConferir(aplicar(r.rascunho));
      setForaDoSul(r.rascunho.foraDoSul);
      setEstado("lido");
    } catch (e) {
      setConferir([]);
      setEstado("falhou");
      setMensagem(e instanceof ApiError && e.status !== 502 && e.status !== 504 ? e.message : MSG_FALHOU);
    }
  };

  /** Chamar logo depois de escolher a imagem (criação, nunca edição). */
  const ler = (file: File) => {
    urlRef.current = null;
    leituraIdRef.current = null;
    void executar(file);
  };

  const lerDeNovo = (file: File | null) => {
    if (file) void executar(file);
  };

  const limpar = () => {
    setEstado("ocioso");
    setMensagem(null);
    setConferir([]);
    setForaDoSul(false);
    urlRef.current = null;
    arquivoRef.current = null;
    leituraIdRef.current = null;
  };

  /** Guarda o valor lido para saber, na hora de publicar, o que foi corrigido. */
  const lembrarPreenchido = (campo: string, valor: string) => {
    preenchidosRef.current[campo] = valor;
  };

  const medir = (atuais: Record<string, string>) => {
    const id = leituraIdRef.current;
    if (!id) return;
    const corrigidos = Object.entries(preenchidosRef.current)
      .filter(([campo, valor]) => (atuais[campo] ?? "") !== valor)
      .map(([campo]) => campo);
    void eventosService.medirFlyer({ leituraId: id, camposCorrigidos: corrigidos });
    leituraIdRef.current = null;
  };

  return {
    estado,
    mensagem,
    conferir,
    foraDoSul,
    avisoForaDoSul: foraDoSul ? ERRO_FORA_DO_SUL : null,
    legenda,
    setLegenda,
    ler,
    lerDeNovo,
    limpar,
    lembrarPreenchido,
    medir,
  };
};
