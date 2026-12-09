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
import { conteudoDoItem, podeIrParaStory } from "../compartilhar-story";
import styles from "../inicio.module.css";

type Props = {
  item: ItemAtividade;
  tokenUid: string | undefined;
  /** Imagem do carrossel na tela (só foto). */
  indiceFoto: number;
  podeCopiar: boolean;
  onCopiar: () => void;
  onAviso: (mensagem: string) => void;
  onFechar: () => void;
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

export const FolhaCompartilharAtividade = ({
  item,
  tokenUid,
  indiceFoto,
  podeCopiar,
  onCopiar,
  onAviso,
  onFechar,
}: Props) => {
  useCamadaCheia(true);
  const [montado, setMontado] = useState(false);
  const [previa, setPrevia] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [existente, setExistente] = useState<StoryPublica | null>(null);
  const [verStory, setVerStory] = useState(false);
  const permitido = podeIrParaStory(item);
  const conteudo = useMemo(() => conteudoDoItem(item), [item]);

  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    if (!permitido || !tokenUid) return;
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
  }, [item, permitido, tokenUid]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !verStory) onFechar();
    };
    document.addEventListener("keydown", onEsc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onEsc);
      document.body.style.overflow = prev;
    };
  }, [onFechar, verStory]);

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
      onAviso("Adicionado ao seu story");
      onFechar();
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível adicionar ao story");
      setPublicando(false);
    }
  };

  if (!montado) return null;

  const fotoUrl =
    item.alvo.tipo === "post"
      ? (item.alvo.fotosUrls?.[indiceFoto] ?? item.alvo.fotoUrl)
      : null;

  return createPortal(
    <>
      <button
        type="button"
        className={styles.folhaFundo}
        aria-label="Fechar"
        onClick={onFechar}
      />
      <div className={styles.folha} role="dialog" aria-modal="true" aria-label="Compartilhar">
        <button type="button" className={styles.alca} aria-label="Fechar" onClick={onFechar} />
        {previa ? (
          <>
            <h2 className={styles.folhaTitulo}>Prévia do story</h2>
            <div className={styles.previaStory} data-testid="previa-story">
              {conteudo ? (
                <CardConteudoStory conteudo={conteudo} />
              ) : fotoUrl ? (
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
                onClick={() => setPrevia(false)}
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
          </>
        ) : (
          <>
            <h2 className={styles.folhaTitulo}>Compartilhar</h2>
            <ul className={styles.folhaOpcoes}>
              {permitido ? (
                <li>
                  {existente ? (
                    <button
                      type="button"
                      className={styles.opcao}
                      onClick={() => setVerStory(true)}
                    >
                      <span className="material-symbols-outlined" aria-hidden>
                        check_circle
                      </span>
                      <span className={styles.opcaoTexto}>
                        Já está no seu story
                        <small>Ver story</small>
                      </span>
                    </button>
                  ) : (
                    <button type="button" className={styles.opcao} onClick={() => setPrevia(true)}>
                      <span className="material-symbols-outlined" aria-hidden>
                        add_circle
                      </span>
                      <span className={styles.opcaoTexto}>Compartilhar no meu story</span>
                    </button>
                  )}
                </li>
              ) : null}
              {podeCopiar ? (
                <li>
                  <button
                    type="button"
                    className={styles.opcao}
                    onClick={() => {
                      onCopiar();
                      onFechar();
                    }}
                  >
                    <span className="material-symbols-outlined" aria-hidden>
                      link
                    </span>
                    <span className={styles.opcaoTexto}>Copiar link</span>
                  </button>
                </li>
              ) : null}
            </ul>
          </>
        )}
      </div>
      {existente && tokenUid ? (
        <PlayerStories
          aberto={verStory}
          alvo={{ tipo: "usuario", id: tokenUid }}
          destaqueId={existente.id}
          onFechar={() => {
            setVerStory(false);
            onFechar();
          }}
        />
      ) : null}
    </>,
    document.body,
  );
};
