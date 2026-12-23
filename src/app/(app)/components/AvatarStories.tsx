"use client";

import { useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { useAuth } from "@/hooks/useAuth";
import { VisualizadorFotos } from "@/components/fotos/VisualizadorFotos";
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
};

const AvatarFoto = ({ fotoUrl }: Pick<Props, "fotoUrl">) => (
  <span className={styles.wrap}>
    {fotoUrl ? (
      <Foto
        src={fotoUrl}
        tamanho="mini"
        alt=""
        className={`${styles.foto} ${styles.cartao}`}
        referrerPolicy="no-referrer"
      />
    ) : (
      <span className={`${styles.vazio} ${styles.cartao}`} aria-hidden>
        <span className="material-symbols-outlined">person</span>
      </span>
    )}
  </span>
);

/** Só com foto: a inicial não é clicável (SPEC 092 AM13). */
const podeAmpliar = ({ fotoUrl }: Pick<Props, "fotoUrl">) =>
  fotoUrl.trim() !== "";

const FotoAmpliada = ({ fotoUrl, nome, onFechar }: { fotoUrl: string; nome: string; onFechar: () => void }) => (
  <VisualizadorFotos fotos={[fotoUrl]} indiceInicial={0} rotulo={`Foto de ${nome}`} onFechar={onFechar} />
);

const AvatarProprio = ({ uid, fotoUrl, nome }: Props) => {
  const [ampliada, setAmpliada] = useState(false);
  const anel = useAnelStories(uid, nome, podeAmpliar({ fotoUrl }) ? () => setAmpliada(true) : undefined);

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
          <Foto
            src={fotoUrl}
            tamanho="mini"
            alt=""
            className={`${styles.foto} ${styles.cartao} ${anel.tem ? styles.verde : ""}`}
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className={`${styles.vazio} ${styles.cartao} ${anel.tem ? styles.verde : ""}`} aria-hidden>
            <span className="material-symbols-outlined">person</span>
          </span>
        )}
      </button>
      {anel.erro ? (
        <span className={styles.erro} role="alert">
          {anel.erro}
        </span>
      ) : null}
      {anel.menu ? (
        <span
          className={styles.menu}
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
      {ampliada ? <FotoAmpliada fotoUrl={fotoUrl} nome={nome} onFechar={() => setAmpliada(false)} /> : null}
    </span>
  );
};

/** SPEC 081 — foto simples, mas `?stories=1` (aviso "compartilhou no story") abre o player. */
const AvatarOutro = ({ uid, fotoUrl, nome }: Props) => {
  const tem = useTemStories(uid);
  const player = usePlayerDetalhe(tem);
  const [ampliada, setAmpliada] = useState(false);
  return (
    <>
      {podeAmpliar({ fotoUrl }) ? (
        <button
          type="button"
          className={styles.botao}
          aria-label={`Ver foto de ${nome}`}
          onClick={() => setAmpliada(true)}
        >
          <AvatarFoto fotoUrl={fotoUrl} />
        </button>
      ) : (
        <AvatarFoto fotoUrl={fotoUrl} />
      )}
      {ampliada ? <FotoAmpliada fotoUrl={fotoUrl} nome={nome} onFechar={() => setAmpliada(false)} /> : null}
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
