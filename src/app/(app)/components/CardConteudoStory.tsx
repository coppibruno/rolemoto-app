"use client";

import { useMemo } from "react";
import { Foto } from "@/components/fotos/Foto";
import { MapaEstatico } from "@/components/maps/MapaEstatico";
import {
  formatarDistancia,
  formatarDuracao,
  formatarVelocidade,
} from "@/lib/telemetria/formatar-telemetria";
import { decodificarPolyline } from "@/lib/telemetria/tracado";
import type { ConteudoStory } from "@/types/story-local";
import { dataHoraCurta } from "@/app/(app)/inicio/atividade-texto";
import styles from "./card-conteudo-story.module.css";

type Props = { conteudo: ConteudoStory };

const Selo = ({ texto }: { texto: string }) => <span className={styles.selo}>{texto}</span>;

const Telemetria = ({ conteudo }: { conteudo: Extract<ConteudoStory, { tipo: "telemetria" }> }) => {
  const trajeto = useMemo(
    () => decodificarPolyline(conteudo.tracadoResumo || ""),
    [conteudo.tracadoResumo],
  );
  const inicio = trajeto[0];
  const fim = trajeto.length > 1 ? trajeto[trajeto.length - 1] : inicio;
  return (
    <div className={styles.cartao}>
      <div className={styles.mapa}>
        {inicio && fim ? (
          <MapaEstatico
            className={styles.mapa}
            aria-label={`Traçado de ${conteudo.titulo}`}
            trajeto={trajeto}
            marcadores={[
              { ...inicio, cor: "var(--tertiary)", rotulo: "A" },
              { ...fim, cor: "var(--tertiary)", rotulo: "B" },
            ]}
          />
        ) : null}
      </div>
      <div className={styles.corpo}>
        <h3 className={styles.titulo}>{conteudo.titulo}</h3>
        <div className={styles.metricas}>
          <span>
            <strong>{formatarDistancia(conteudo.distanciaKm)}</strong>
            Distância
          </span>
          <span>
            <strong>{formatarDuracao(conteudo.tempoMovimentoSegundos)}</strong>
            Em movimento
          </span>
          <span>
            <strong>{formatarVelocidade(conteudo.velocidadeMediaKmh)}</strong>
            Média
          </span>
        </div>
      </div>
    </div>
  );
};

/** SPEC 081 — o mesmo card na prévia e no player (9:16). */
export const CardConteudoStory = ({ conteudo }: Props) => {
  if (conteudo.tipo === "telemetria") {
    return (
      <div className={styles.raiz} data-card-story="telemetria">
        <div className={styles.quadro}>
          <Telemetria conteudo={conteudo} />
        </div>
      </div>
    );
  }
  const capa = conteudo.fotoCapaUrl;
  const ehRole = conteudo.tipo === "role";
  const quando = conteudo.dataHora
    ? dataHoraCurta(conteudo.dataHora, ehRole && conteudo.saidaOculta)
    : "Horário revelado ao entrar";
  const onde = ehRole ? conteudo.saidaNome : conteudo.localNome;
  return (
    <div className={styles.raiz} data-card-story={conteudo.tipo}>
      {capa ? <Foto src={capa} tamanho="media" alt="" className={styles.fundo} aria-hidden /> : null}
      <div className={styles.quadro}>
        <div className={styles.cartao}>
          <div className={styles.capa}>
            {capa ? <Foto src={capa} tamanho="media" alt="" /> : null}
            {conteudo.encerrado ? <Selo texto="Encerrado" /> : null}
          </div>
          <div className={styles.corpo}>
            <h3 className={styles.titulo}>{conteudo.titulo}</h3>
            <p className={styles.meta}>{quando}</p>
            {onde ? <p className={styles.meta}>{onde}</p> : null}
            {ehRole && conteudo.destinoNome ? (
              <p className={styles.meta}>→ {conteudo.destinoNome}</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
