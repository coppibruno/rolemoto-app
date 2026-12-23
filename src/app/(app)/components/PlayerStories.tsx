"use client";

import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Foto } from "@/components/fotos/Foto";
import { hrefPost } from "@/types/post-foto";
import type { DirecaoPessoaStory } from "@/app/(app)/stories/pessoas-story";
import type { AlvoPlayer, MencaoStory, StoryPublica } from "@/types/story-local";
import { tempoRelativoStory } from "@/app/(app)/stories/formatar-tempo-story";
import { useReelStories } from "@/app/(app)/stories/hooks/useReelStories";
import { MenuModeracao } from "@/app/(app)/moderacao/components/MenuModeracao";
import { EsqueletoFotoStory } from "./EsqueletoFotoStory";
import { PalcoCardStory } from "./PalcoCardStory";
import { PalcoFotoStory } from "./PalcoFotoStory";
import { RespostaStory } from "./RespostaStory";
import styles from "./player-stories.module.css";

type Props = {
  aberto: boolean;
  alvo: AlvoPlayer | null;
  destaqueId?: string | null;
  inicial?: StoryPublica | null;
  comecarNoFim?: boolean;
  onTrocarPessoa?: (direcao: DirecaoPessoaStory) => boolean;
  onFechar: () => void;
  onMudou?: () => void;
};

export const PlayerStories = ({
  aberto,
  alvo,
  destaqueId,
  inicial,
  comecarNoFim,
  onTrocarPessoa,
  onFechar,
  onMudou,
}: Props) => {
  const router = useRouter();
  const reel = useReelStories({
    aberto,
    alvo,
    destaqueId,
    inicial,
    comecarNoFim,
    onTrocarPessoa,
    onFechar,
    onMudou,
  });
  if (!reel.montado || !aberto) return null;

  const story = reel.story;

  const abrirMarca = (mencao: MencaoStory) => {
    onFechar();
    router.push(mencao.tipo === "local" ? `/locais/${mencao.id}` : `/eventos/${mencao.id}`);
  };

  const abrirPublicacao = (publicacao: { id: string; autorUid: string }) => {
    onFechar();
    router.push(hrefPost(publicacao.autorUid, publicacao.id));
  };

  const abrirDestino = (href: string) => {
    onFechar();
    router.push(href);
  };

  const abrirPerfil = () => {
    if (!story) return;
    onFechar();
    router.push(
      reel.minha ? "/perfil" : `/perfil/${encodeURIComponent(story.autor.uid)}`,
    );
  };

  const classesPlayer = [
    styles.player,
    story && !reel.minha ? styles.playerComResposta : "",
    reel.descida > 0 ? styles.playerDescendo : "",
    reel.descida > 0 && reel.arrastando ? styles.playerArrastando : "",
  ].filter(Boolean).join(" ");

  return createPortal(
    <div
      className={classesPlayer}
      style={
        reel.descida > 0
          ? {
            transform: `translate3d(0, ${reel.descida}px, 0) scale(${1 - Math.min(reel.descida, 400) / 1600})`,
          }
          : undefined
      }
      data-player-stories=""
      role="dialog"
      aria-modal="true"
      aria-label="Fotos"
      aria-busy={Boolean(story) && !reel.midiaPronta}
    >
      <div className={styles.topo}>
        <div className={styles.barras}>
          {reel.stories.map((item, i) => (
            <span
              key={item.id}
              className={
                i === reel.indice && !reel.midiaPronta
                  ? `${styles.trilho} ${styles.trilhoAguarda}`
                  : styles.trilho
              }
            >
              <span
                className={styles.preenchimento}
                style={{
                  width: i < reel.indice ? "100%" : i === reel.indice ? `${reel.progresso}%` : "0%",
                }}
              />
            </span>
          ))}
        </div>
        <div className={styles.cabeca}>
          <button type="button" className={styles.fechar} onClick={onFechar} aria-label="Fechar">
            <span className="material-symbols-outlined" aria-hidden>
              close
            </span>
          </button>
          {story ? (
            <>
              <button
                type="button"
                className={styles.perfil}
                aria-label={reel.minha ? "Ver seu perfil" : `Ver perfil de ${story.autor.apelido}`}
                onPointerDown={(evento) => evento.stopPropagation()}
                onClick={(evento) => {
                  evento.stopPropagation();
                  abrirPerfil();
                }}
              >
                {story.autor.fotoUrl ? (
                  <Foto src={story.autor.fotoUrl} tamanho="mini" alt="" className={styles.avatar} />
                ) : (
                  <span className={styles.avatar} />
                )}
                <span className={styles.meta}>
                  <span className={styles.apelido}>{story.autor.apelido}</span>
                  <span className={styles.tempo}>{tempoRelativoStory(story.createdAt)}</span>
                </span>
              </button>
              {reel.minha ? (
                <button type="button" className={styles.apagar} onClick={() => reel.setConfirmando(true)}>
                  Apagar
                </button>
              ) : (
                <MenuModeracao
                  contexto="story"
                  alvoId={story.id}
                  autorUid={story.autor.uid}
                  autorApelido={story.autor.apelido}
                  variante="escuro"
                  onBloqueado={onFechar}
                />
              )}
            </>
          ) : null}
        </div>
        {reel.confirmando ? (
          <div className={styles.confirma}>
            <span>Apagar esta foto?</span>
            <span className={styles.acoes}>
              <button type="button" className={styles.cancelar} onClick={() => reel.setConfirmando(false)}>
                Cancelar
              </button>
              <button type="button" className={styles.confirmar} onClick={() => void reel.apagar()} disabled={reel.apagando}>
                Apagar
              </button>
            </span>
          </div>
        ) : null}
      </div>
      {story && story.conteudo ? (
        <PalcoCardStory
          story={story}
          onPronta={reel.marcarMidiaPronta}
          onSegurar={reel.segurar}
          onMover={reel.mover}
          onSoltar={reel.soltar}
          onCancelar={reel.cancelarToque}
          deslocamento={reel.deslocamento}
          arrastando={reel.arrastando}
          onDestino={abrirDestino}
        />
      ) : story ? (
        <PalcoFotoStory
          story={story}
          onPronta={reel.marcarMidiaPronta}
          onSegurar={reel.segurar}
          onMover={reel.mover}
          onSoltar={reel.soltar}
          onCancelar={reel.cancelarToque}
          deslocamento={reel.deslocamento}
          arrastando={reel.arrastando}
          onMarca={abrirMarca}
          onPublicacao={abrirPublicacao}
        />
      ) : null}
      {story && !reel.minha ? (
        <RespostaStory
          key={story.id}
          storyId={story.id}
          autorUid={story.autor.uid}
          autorApelido={story.autor.apelido}
          onFoco={reel.setRespondendo}
          onEnviada={onFechar}
        />
      ) : null}
      {story ? null : (
        <div className={styles.palco}>
          {reel.carregando ? (
            <EsqueletoFotoStory />
          ) : reel.erro ? (
            <div className={styles.vazio}>
              <p>Não foi possível abrir as fotos.</p>
              <button type="button" className={styles.tentar} onClick={reel.tentarDeNovo}>
                Tentar de novo
              </button>
            </div>
          ) : (
            <p className={styles.estado}>Nenhuma foto nas últimas 24 h</p>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
};
