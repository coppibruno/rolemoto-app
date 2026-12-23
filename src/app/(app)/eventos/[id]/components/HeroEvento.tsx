"use client";

import { useState } from "react";
import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import { urlClube } from "@/lib/motoclube";
import { OPCOES_TIPO } from "@/app/(app)/criar-evento/constants";
import { labelCountdownEvento } from "@/lib/countdown-evento";
import { VisualizadorFotos } from "@/components/fotos/VisualizadorFotos";
import {
  classeFundoCapa,
  classeImagemInteira,
  estiloFundoCapa,
} from "@/components/capa/capa-inteira";
import type { EventoDetalhe } from "@/types/evento";
import type { StoryPublica } from "@/types/story-local";
import { BotaoPostarStory } from "@/app/(app)/components/BotaoPostarStory";
import { AnelCapaStory } from "@/app/(app)/feed/components/AnelCapaStory";
import styles from "../evento-detalhe.module.css";

type Props = {
  evento: EventoDetalhe;
  onAbrirStories: () => void;
  onStoryCriada: (story: StoryPublica) => void;
};

/** Legado: `moto_point_semanal` virou `moto_point` + série (SPEC 092 AM14). */
const tipoNormalizado = (tipo: string): string =>
  tipo === "moto_point_semanal" ? "moto_point" : tipo;

export const HeroEvento = ({
  evento,
  onAbrirStories,
  onStoryCriada,
}: Props) => {
  const tipo = OPCOES_TIPO.find((item) => item.valor === tipoNormalizado(evento.tipo));
  const countdown = labelCountdownEvento(
    evento.dataHoraAbertura,
    evento.dataHoraEncerramento,
  );
  const alvoAlbum = evento.localId
    ? { tipo: "local" as const, id: evento.localId }
    : { tipo: "evento" as const, id: evento.id };
  const [fotoAberta, setFotoAberta] = useState(false);

  return (
    <section className={styles.hero}>
      {/* Sem foto não há capa; só uma faixa baixa quando há stories para abrir. */}
      {evento.fotoCapaUrl || evento.storiesAtivas > 0 ? (
        <div
          className={
            evento.fotoCapaUrl
              ? `${styles.heroCapa} ${classeFundoCapa}`
              : styles.heroCapaVazia
          }
          style={evento.fotoCapaUrl ? estiloFundoCapa(evento.fotoCapaUrl) : undefined}
        >
          {evento.fotoCapaUrl ? (
            <button
              type="button"
              className={styles.botaoCapa}
              aria-label={`Ver foto de ${evento.titulo} inteira`}
              onClick={() => setFotoAberta(true)}
            >
              <Foto
                src={evento.fotoCapaUrl}
                tamanho="media"
                prioridade
                alt=""
                className={`${styles.heroCapaImg} ${classeImagemInteira}`}
              />
            </button>
          ) : null}
          {evento.storiesAtivas > 0 ? (
            <div className={styles.anelHero}>
              <AnelCapaStory
                alvo={alvoAlbum}
                nome={evento.titulo}
                contagem={evento.storiesAtivas}
                onAbrir={onAbrirStories}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      <div className={styles.heroCorpo}>
        <p className={styles.kicker}>
          {tipo?.label ?? "Evento"}
          <span className={styles.kickerSep} aria-hidden>
            /
          </span>
          <span className={styles.kickerCountdown}>{countdown}</span>
        </p>
        <h2 className={styles.tituloHero}>{evento.titulo}</h2>
        {evento.motoclube ? (
          <Link href={urlClube(evento.motoclube.slug)} className={styles.organizador}>
            {evento.motoclube.brasaoUrl ? (
              <Foto src={evento.motoclube.brasaoUrl} tamanho="mini" alt="" width={24} height={24} />
            ) : null}
            Organizado por {evento.motoclube.nome}
          </Link>
        ) : null}
        {evento.podePostarStory ? (
          <BotaoPostarStory
            alvo={{ tipo: "evento", id: evento.id, localId: evento.localId }}
            nome={evento.titulo}
            onCriada={onStoryCriada}
          />
        ) : null}
      </div>
      {fotoAberta && evento.fotoCapaUrl ? (
        <VisualizadorFotos
          fotos={[evento.fotoCapaUrl]}
          indiceInicial={0}
          rotulo={`Foto de ${evento.titulo}`}
          onFechar={() => setFotoAberta(false)}
        />
      ) : null}
    </section>
  );
};
