"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { uploadFotoPost } from "@/lib/storage";
import { LIMITE_FOTOS_POST, LIMITE_LEGENDA } from "@/types/post-foto";
import type { MencaoOpcao } from "@/app/(app)/stories/hooks/usePublicarStoryPerfil";
import { useCapturaFoto } from "@/app/(app)/stories/hooks/useCapturaFoto";
import { recarregarTemStories } from "@/app/(app)/stories/hooks/useTemStories";
import { guardarAvisoPublicacao } from "../../../aviso-publicacao";
import { postsService } from "../../../services/posts.service";

export const useNovaFoto = () => {
  const router = useRouter();
  const { firebaseUser } = useAuth();
  /** Carrossel na ordem escolhida; a primeira é a capa. */
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [avisoLimite, setAvisoLimite] = useState(false);
  const [legenda, setLegenda] = useState("");
  const [marca, setMarca] = useState<MencaoOpcao | null>(null);
  const [noStory, setNoStory] = useState(false);
  /** SPEC 078 — "Publicar foto no clube": a marca do clube já vem preenchida. */
  const [marcaClube, setMarcaClube] = useState<{ id: string; nome: string; slug: string } | null>(
    null,
  );
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const adicionar = useCallback((arquivo: File) => {
    setArquivos((atual) => {
      if (atual.length >= LIMITE_FOTOS_POST) {
        setAvisoLimite(true);
        return atual;
      }
      return [...atual, arquivo];
    });
  }, []);
  const captura = useCapturaFoto(adicionar);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("motoclube");
    if (id) setMarcaClube({ id, nome: q.get("nome") ?? "motoclube", slug: q.get("slug") ?? "" });
  }, []);

  useEffect(() => {
    const urls = arquivos.map((arquivo) => URL.createObjectURL(arquivo));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [arquivos]);

  const remover = (indice: number) => {
    setAvisoLimite(false);
    setArquivos((atual) => atual.filter((_, i) => i !== indice));
  };

  /** Leva a foto para o começo: vira a capa (grade, story ao publicar). */
  const tornarCapa = (indice: number) => {
    setArquivos((atual) =>
      indice <= 0 || indice >= atual.length
        ? atual
        : [atual[indice], ...atual.filter((_, i) => i !== indice)],
    );
  };

  const publicar = async () => {
    if (arquivos.length === 0 || enviando) return;
    if (!firebaseUser) {
      setErro("Sessão expirada. Entre de novo para publicar.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const uid = firebaseUser.uid;
      const fotosUrls = await Promise.all(arquivos.map((arquivo) => uploadFotoPost(uid, arquivo)));
      const resposta = await postsService.publicar({
        fotosUrls,
        legenda,
        marca: marcaClube
          ? { tipo: "motoclube", id: marcaClube.id }
          : marca
            ? { tipo: marca.tipo, id: marca.id }
            : null,
        encaminharStory: noStory,
      });
      if (resposta.erroStory) {
        guardarAvisoPublicacao(`O post foi publicado. O story não foi: ${resposta.erroStory}`);
      }
      if (resposta.story) void recarregarTemStories(firebaseUser.uid);
      router.replace(marcaClube?.slug ? `/motoclubes/${marcaClube.slug}#fotos` : "/perfil");
    } catch (e) {
      const plural = arquivos.length > 1 ? "as fotos" : "a foto";
      setErro(e instanceof ApiError ? e.message : `Não foi possível publicar ${plural}.`);
      setEnviando(false);
    }
  };

  return {
    captura,
    arquivos,
    previews,
    podeAdicionar: arquivos.length < LIMITE_FOTOS_POST,
    remover,
    tornarCapa,
    legenda,
    setLegenda: (valor: string) => setLegenda(valor.slice(0, LIMITE_LEGENDA)),
    marca,
    setMarca,
    marcaClube,
    noStory,
    setNoStory,
    enviando,
    erro:
      erro ??
      captura.erro ??
      (avisoLimite ? `Máximo de ${LIMITE_FOTOS_POST} fotos por post.` : null),
    publicar,
  };
};
