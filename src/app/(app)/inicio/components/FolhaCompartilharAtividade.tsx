"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ApiError } from "@/lib/api";
import type { ItemAtividade } from "@/types/atividade";
import type { StoryPublica } from "@/types/story-local";
import { CardConteudoStory } from "@/app/(app)/components/CardConteudoStory";
import { PlayerStories } from "@/app/(app)/components/PlayerStories";
import { postsService } from "@/app/(app)/perfil/services/posts.service";
import { useCamadaCheia } from "@/app/(app)/stories/camada-cheia";
import { storiesService } from "@/app/(app)/stories/services/stories.service";
import { FolhaCompartilhar, OpcaoFolha } from "@/components/compartilhar/FolhaCompartilhar";
import type { ControleCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { conteudoDoItem, podeIrParaStory } from "../compartilhar-story";
import styles from "../inicio.module.css";

type Props = {
  item: ItemAtividade;
  tokenUid: string | undefined;
  /** Imagem do carrossel na tela (só foto). */
  indiceFoto: number;
  /** A folha única (SPEC 094 CP1): Enviar, Copiar link e Imagem para story. */
  controle: ControleCompartilhar;
};

type TipoCard = "role" | "evento" | "telemetria";

const jaNoStory = (item: ItemAtividade, stories: StoryPublica[]): StoryPublica | null => {
  const alvo = item.alvo;
  return (
    stories.find((s) => {
      if (alvo.tipo === "post") return s.publicacao?.id === alvo.id;
      return s.conteudo?.tipo === alvo.tipo && s.conteudo.id === alvo.id;
    }) ?? null
  );
};

/**
 * SPEC 081 + SPEC 094 CP6: a folha do feed é a `FolhaCompartilhar`, com a ação extra
 * "Compartilhar no meu story" (o story do próprio app) e a prévia dele.
 */
export const FolhaCompartilharAtividade = ({ item, tokenUid, indiceFoto, controle }: Props) => {
  const [previa, setPrevia] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [existente, setExistente] = useState<StoryPublica | null>(null);
  const [verStory, setVerStory] = useState(false);
  const [montado, setMontado] = useState(false);
  const permitido = podeIrParaStory(item);
  const conteudo = useMemo(() => conteudoDoItem(item), [item]);
  const { aberta, fechar, abrir, avisar } = controle;
  useCamadaCheia(previa);

  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    if (!aberta || !permitido || !tokenUid) return;
    let cancelado = false;
    storiesService
      .listar({ tipo: "usuario", id: tokenUid })
      .then((lista) => {
        if (!cancelado) setExistente(jaNoStory(item, lista.stories));
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [aberta, item, permitido, tokenUid]);

  const publicar = async () => {
    if (publicando) return;
    setPublicando(true);
    setErro(null);
    try {
      if (item.alvo.tipo === "post") {
        await postsService.encaminhar(item.alvo.id, indiceFoto);
      } else if (item.alvo.tipo === "role" || item.alvo.tipo === "evento" || item.alvo.tipo === "telemetria") {
        await storiesService.compartilhar(item.alvo.tipo as TipoCard, item.alvo.id);
      }
      avisar("Adicionado ao seu story");
      setPrevia(false);
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível adicionar ao story");
    } finally {
      setPublicando(false);
    }
  };

  const fotoUrl =
    item.alvo.tipo === "post"
      ? (item.alvo.fotosUrls?.[indiceFoto] ?? item.alvo.fotoUrl)
      : null;

  const extras = permitido ? (
    existente ? (
      <OpcaoFolha
        icone="check_circle"
        rotulo="Já está no seu story"
        sub="Ver story"
        onClick={() => {
          fechar();
          setVerStory(true);
        }}
      />
    ) : (
      <OpcaoFolha
        icone="add_circle"
        rotulo="Enviar no meu story"
        onClick={() => {
          fechar();
          setPrevia(true);
        }}
      />
    )
  ) : null;

  return (
    <>
      <FolhaCompartilhar controle={controle} acoesExtras={extras} />
      {montado && previa
        ? createPortal(
            <div onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={styles.folhaFundo}
                aria-label="Fechar"
                onClick={() => setPrevia(false)}
              />
              <div className={styles.folha} role="dialog" aria-modal="true" aria-label="Prévia do story">
                <button
                  type="button"
                  className={styles.alca}
                  aria-label="Fechar"
                  onClick={() => setPrevia(false)}
                />
                <h2 className={styles.folhaTitulo}>Prévia do story</h2>
                <div className={styles.previaStory} data-testid="previa-story">
                  {conteudo ? (
                    <CardConteudoStory conteudo={conteudo} />
                  ) : fotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={fotoUrl} alt="" className={styles.previaFoto} />
                  ) : null}
                </div>
                {erro ? (
                  <p className={styles.folhaErro} role="alert">
                    {erro}
                  </p>
                ) : null}
                <div className={styles.folhaAcoes}>
                  <button
                    type="button"
                    className={styles.opcaoSecundaria}
                    onClick={() => {
                      setPrevia(false);
                      abrir();
                    }}
                    disabled={publicando}
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    className={styles.opcaoPrimaria}
                    onClick={() => void publicar()}
                    disabled={publicando}
                  >
                    {publicando ? "Publicando…" : "Publicar"}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {existente && tokenUid ? (
        <PlayerStories
          aberto={verStory}
          alvo={{ tipo: "usuario", id: tokenUid }}
          destaqueId={existente.id}
          onFechar={() => setVerStory(false)}
        />
      ) : null}
    </>
  );
};
