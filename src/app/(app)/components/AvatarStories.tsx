"use client";

import { useAuth } from "@/hooks/useAuth";
import { ComposerStory } from "@/app/(app)/stories/components/ComposerStory";
import { EntradaFotoStory } from "@/app/(app)/stories/components/EntradaFotoStory";
import { PlayerStories } from "@/app/(app)/components/PlayerStories";
import { useAnelStories } from "@/app/(app)/stories/hooks/useAnelStories";
import { usePlayerDetalhe } from "@/app/(app)/stories/hooks/usePlayerDetalhe";
import { useTemStories } from "@/app/(app)/stories/hooks/useTemStories";
import styles from "./avatar-stories.module.css";

type Props = {
  uid: string;
  fotoUrl: string;
  nome: string;
  tamanho: "header" | "cartao";
};

const AvatarFoto = ({ fotoUrl, tamanho }: Pick<Props, "fotoUrl" | "tamanho">) => (
  <span className={styles.wrap}>
    {fotoUrl ? (
      <img
        src={fotoUrl}
        alt=""
        className={`${styles.foto} ${styles[tamanho]}`}
        referrerPolicy="no-referrer"
      />
    ) : (
      <span className={`${styles.vazio} ${styles[tamanho]}`} aria-hidden>
        <span className="material-symbols-outlined">person</span>
      </span>
    )}
  </span>
);

const AvatarProprio = ({ uid, fotoUrl, nome, tamanho }: Props) => {
  const anel = useAnelStories(uid, nome);

  return (
    <span className={styles.wrap}>
      <EntradaFotoStory captura={anel.captura} />
      <button
        type="button"
        className={styles.botao}
        aria-label={anel.rotulo}
        aria-expanded={anel.menu}
        onPointerDown={(evento) => evento.stopPropagation()}
        onClick={anel.abrir}
      >
        {fotoUrl ? (
          <img
            src={fotoUrl}
            alt=""
            className={`${styles.foto} ${styles[tamanho]} ${anel.tem ? styles.verde : ""}`}
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className={`${styles.vazio} ${styles[tamanho]} ${anel.tem ? styles.verde : ""}`} aria-hidden>
            <span className="material-symbols-outlined">person</span>
          </span>
        )}
      </button>
      {anel.erro ? (
        <span className={`${styles.erro} ${tamanho === "header" ? styles.ancoraDireita : ""}`} role="alert">
          {anel.erro}
        </span>
      ) : null}
      {anel.menu ? (
        <span
          className={`${styles.menu} ${tamanho === "header" ? styles.ancoraDireita : ""}`}
          onPointerDown={(evento) => evento.stopPropagation()}
        >
          {anel.opcoes.map((opcao) => (
            <button key={opcao.rotulo} type="button" className={styles.opcao} onClick={opcao.aoClicar}>
              {opcao.rotulo}
            </button>
          ))}
        </span>
      ) : null}
      {anel.arquivo ? (
        <ComposerStory arquivo={anel.arquivo} onDescartar={anel.descartar} onPublicada={anel.publicada} />
      ) : null}
      <PlayerStories
        aberto={anel.player.aberto}
        alvo={{ tipo: "usuario", id: uid }}
        destaqueId={anel.player.destaqueId}
        inicial={anel.player.inicial}
        onFechar={anel.player.fechar}
      />
    </span>
  );
};

/** SPEC 081 — foto simples, mas `?stories=1` (aviso "compartilhou no story") abre o player. */
const AvatarOutro = ({ uid, fotoUrl, tamanho }: Props) => {
  const tem = useTemStories(uid);
  const player = usePlayerDetalhe(tem);
  return (
    <>
      <AvatarFoto fotoUrl={fotoUrl} tamanho={tamanho} />
      <PlayerStories
        aberto={player.aberto}
        alvo={{ tipo: "usuario", id: uid }}
        destaqueId={player.destaqueId}
        inicial={player.inicial}
        onFechar={player.fechar}
      />
    </>
  );
};

export const AvatarStories = (props: Props) => {
  const { usuario } = useAuth();
  if (usuario?.uid !== props.uid) {
    return <AvatarOutro {...props} />;
  }
  return <AvatarProprio {...props} />;
};
