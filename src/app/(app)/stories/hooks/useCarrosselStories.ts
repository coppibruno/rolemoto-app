"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import type { PessoaStory, StoryPublica } from "@/types/story-local";
import { filaPessoasStory, pessoaVizinha, type DirecaoPessoaStory } from "../pessoas-story";
import { storiesService } from "../services/stories.service";
import { useCapturaFoto } from "./useCapturaFoto";

export const useCarrosselStories = (geracao = 0) => {
  const { usuario } = useAuth();
  const [pessoas, setPessoas] = useState<PessoaStory[]>([]);
  const [erro, setErro] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [alvoId, setAlvoId] = useState<string | null>(null);
  const [comecarNoFim, setComecarNoFim] = useState(false);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [inicial, setInicial] = useState<StoryPublica | null>(null);
  const captura = useCapturaFoto(setArquivo);

  const recarregar = useCallback(() => {
    storiesService
      .pessoas()
      .then((dados) => {
        setPessoas(dados.pessoas);
        setErro(false);
      })
      .catch(() => setErro(true));
  }, []);

  useEffect(() => {
    let cancelado = false;
    storiesService
      .pessoas()
      .then((dados) => {
        if (!cancelado) setPessoas(dados.pessoas);
      })
      .catch(() => {
        if (!cancelado) setErro(true);
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    if (geracao > 0) recarregar();
  }, [geracao, recarregar]);

  const euApi = pessoas.find((pessoa) => pessoa.propria);
  const eu: PessoaStory | null = euApi ?? (usuario
    ? {
      uid: usuario.uid,
      apelido: usuario.apelido || usuario.nome,
      fotoUrl: usuario.fotoUrl,
      contagem: 0,
      naoVisto: false,
      propria: true,
    }
    : null);
  const outras = pessoas.filter((pessoa) => !pessoa.propria && pessoa.contagem > 0);

  // SPEC 093 AB5: o atalho "Story" abre `/?story=1` e cai direto na câmera do story.
  const abrirPorLink = useRef(false);
  const temEu = eu !== null;
  const abrirCamera = captura.abrir;
  useEffect(() => {
    if (abrirPorLink.current || !temEu) return;
    if (new URLSearchParams(window.location.search).get("story") !== "1") return;
    abrirPorLink.current = true;
    window.history.replaceState(null, "", window.location.pathname);
    abrirCamera();
  }, [temEu, abrirCamera]);

  const abrir = (pessoa: PessoaStory) => {
    if (pessoa.propria && pessoa.contagem === 0) {
      captura.abrir();
      return;
    }
    setInicial(null);
    setComecarNoFim(false);
    setAlvoId(pessoa.uid);
  };

  const trocarPessoa = (direcao: DirecaoPessoaStory) => {
    if (!alvoId) return false;
    const vizinha = pessoaVizinha(filaPessoasStory(eu, outras), alvoId, direcao);
    if (!vizinha) return false;
    setInicial(null);
    setComecarNoFim(direcao === "anterior");
    setAlvoId(vizinha.uid);
    return true;
  };

  const publicada = (story: StoryPublica) => {
    setArquivo(null);
    setInicial(story);
    setComecarNoFim(false);
    setAlvoId(story.autor.uid);
    recarregar();
  };

  const fechar = () => {
    setAlvoId(null);
    setInicial(null);
    setComecarNoFim(false);
    recarregar();
  };

  return {
    eu,
    outras,
    erro,
    carregando,
    abrir,
    novaFoto: captura.abrir,
    captura,
    erroFoto: captura.erro,
    arquivo,
    descartar: () => setArquivo(null),
    publicada,
    playerAberto: alvoId !== null,
    alvoId,
    inicial,
    comecarNoFim,
    trocarPessoa,
    fechar,
    recarregar,
    tentarDeNovo: () => {
      setCarregando(true);
      setErro(false);
      storiesService
        .pessoas()
        .then((dados) => setPessoas(dados.pessoas))
        .catch(() => setErro(true))
        .finally(() => setCarregando(false));
    },
  };
};
