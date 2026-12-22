"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { usePlayerDetalhe } from "./usePlayerDetalhe";
import { useTemStories } from "./useTemStories";
import { useCapturaFoto } from "./useCapturaFoto";
import type { StoryPublica } from "@/types/story-local";

/** `aoVerFoto` (SPEC 092 AM13): no cartão do perfil, tocar na bolinha amplia a foto. */
export const useAnelStories = (uid: string, nome: string, aoVerFoto?: () => void) => {
  const router = useRouter();
  const { usuario } = useAuth();
  const proprio = usuario?.uid === uid;
  const tem = useTemStories(uid);
  const [menu, setMenu] = useState(false);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const player = usePlayerDetalhe(tem);
  const captura = useCapturaFoto(setArquivo);
  const href = proprio ? "/perfil" : `/perfil/${uid}`;

  useEffect(() => {
    if (!menu) return;
    const fechar = () => setMenu(false);
    window.addEventListener("pointerdown", fechar);
    return () => window.removeEventListener("pointerdown", fechar);
  }, [menu]);

  const abrir = () => {
    if (!tem) {
      if (aoVerFoto) aoVerFoto();
      else router.push(href);
      return;
    }
    setMenu((atual) => !atual);
  };

  const verFoto = () => {
    setMenu(false);
    aoVerFoto?.();
  };

  const verFotos = () => {
    setMenu(false);
    player.abrir(null);
  };

  const verPerfil = () => {
    setMenu(false);
    router.push(href);
  };

  const publicada = (story: StoryPublica) => {
    setArquivo(null);
    player.abrir(story.id, story);
  };

  const adicionar = () => {
    setMenu(false);
    captura.abrir();
  };

  const opcoesBase = proprio
    ? [
      { rotulo: "Ver stories", aoClicar: verFotos },
      { rotulo: "Adicionar story", aoClicar: adicionar },
    ]
    : [
      { rotulo: "Visualizar perfil", aoClicar: verPerfil },
      { rotulo: "Visualizar Stories", aoClicar: verFotos },
    ];
  const opcoes = aoVerFoto ? [{ rotulo: "Ver foto", aoClicar: verFoto }, ...opcoesBase] : opcoesBase;

  const rotulo = tem
    ? `Stories de ${nome}`
    : aoVerFoto
      ? `Ver foto de ${nome}`
      : proprio
        ? "Seu perfil"
        : `Perfil de ${nome}`;

  return {
    tem,
    menu,
    abrir,
    opcoes,
    player,
    arquivo,
    descartar: () => setArquivo(null),
    publicada,
    captura,
    erro: captura.erro,
    rotulo,
  };
};
