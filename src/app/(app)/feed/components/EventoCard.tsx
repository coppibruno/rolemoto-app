"use client";

import Link from "next/link";
import { eventoEncerrado } from "@/lib/evento-encerrado";
import { eventoAceitaConvite } from "@/lib/evento-aberto";
import { ROTULO_PARTICIPACAO, horaOcultaEvento } from "@/lib/sigilo-saida";
import type { EventoFeedItem } from "@/types/evento";
import { LABELS_ACESSO_EVENTO } from "../constants";
import { formatarPeriodoEvento } from "../formatar-horario";
import { BotaoCompartilhar } from "@/components/compartilhar/BotaoCompartilhar";
import { paramsEvento } from "@/lib/compartilhar/params";
import { BotaoInscreverEvento } from "./BotaoInscreverEvento";
import { SeloMediaAvaliacoes } from "./SeloMediaAvaliacoes";
import {
  BadgeCapa,
  BadgeKmCapa,
  CapaCard,
  estiloBadgeLabel,
  estiloInterativo,
} from "@/components/card/CapaCard";
import styles from "../feed.module.css";

type Props = {
  evento: EventoFeedItem;
};

const eventoEncerrou = (evento: EventoFeedItem): boolean => eventoEncerrado(evento);

export const EventoCard = ({ evento }: Props) => {
  const href = `/eventos/${evento.id}`;
  const encerrado = eventoEncerrou(evento);
  const mostrarAvaliar =
    evento.inscrito && encerrado && evento.avaliado !== true;
  const mostrarVerAvaliacao = evento.avaliado === true;
  const podeConvidar = eventoAceitaConvite(evento);
  const dadosConvite = {
    id: evento.id,
    titulo: evento.titulo,
    dataHoraAbertura: evento.dataHoraAbertura,
    dataHoraEncerramento: evento.dataHoraEncerramento,
    localNome: evento.local.nome,
    localEndereco: evento.local.endereco,
    fotoCapaUrl: evento.fotoCapaUrl,
    acesso: evento.acesso,
    cancelada: evento.cancelada,
    oculto: evento.horarioOculto === true,
  };

  const periodo = formatarPeriodoEvento(
    evento.dataHoraAbertura,
    evento.dataHoraEncerramento,
    evento.horarioOculto ? horaOcultaEvento(evento.participacao) : undefined,
  );
  const restrito = evento.participacao && evento.participacao !== "aberto";

  return (
    <article className={styles.card}>
      <Link
        href={href}
        className={styles.cardDetalheLink}
        aria-label={`Ver detalhes de ${evento.titulo}`}
      />
      <CapaCard
        fotoUrl={evento.fotoCapaUrl}
        inteira
        iconePlaceholder="local_activity"
        titulo={evento.titulo}
        esmaecida={encerrado}
        subtitulo={
          <>
            <span className="material-symbols-outlined">schedule</span>
            {periodo}
          </>
        }
        seloSobreTitulo={
          evento.aoVivo ? (
            <span
              className={estiloInterativo}
              style={{ alignSelf: "flex-start", marginBottom: 6 }}
            >
              <Link
                href={
                  evento.localId ?
                    `/locais/${evento.localId}?stories=1` :
                    `/eventos/${evento.id}?stories=1`
                }
                className={styles.chipAoVivo}
              >
                Ao vivo
              </Link>
            </span>
          ) : null
        }
        badgeEsquerda={
          <BadgeCapa>
            {restrito && evento.participacao ? (
              <span className="material-symbols-outlined" aria-hidden>
                lock
              </span>
            ) : null}
            <span className={estiloBadgeLabel}>
              {restrito && evento.participacao ?
                `${ROTULO_PARTICIPACAO[evento.participacao]}${
                  evento.motoclubeSigla && evento.participacao !== "fechado" ?
                    ` · ${evento.motoclubeSigla}` :
                    ""
                }` :
                LABELS_ACESSO_EVENTO[evento.acesso]}
            </span>
          </BadgeCapa>
        }
        badgeDireita={
          Number.isFinite(evento.distanciaKm) ? (
            <BadgeKmCapa km={evento.distanciaKm} label={`${evento.distanciaKm} quilômetros`} />
          ) : null
        }
      />
      <div className={styles.cardCorpo}>
        <p className={styles.cardEventoEndereco}>
          <span className="material-symbols-outlined" aria-hidden>
            location_on
          </span>
          <span>{evento.local.endereco}</span>
        </p>
        <div className={`${styles.cardEventoBadges} ${styles.cardDetalheAcao}`}>
          {restrito ? (
            <span className={styles.badgeAcesso}>{LABELS_ACESSO_EVENTO[evento.acesso]}</span>
          ) : null}
          {evento.recorrencia ? (
            <span className={styles.badgeQuando}>{evento.recorrencia.rotulo}</span>
          ) : null}
          <SeloMediaAvaliacoes
            notaMedia={evento.notaMedia ?? 0}
            totalAvaliacoes={evento.totalAvaliacoes ?? 0}
            href={`/eventos/${evento.id}/avaliacoes`}
          />
          <BotaoCompartilhar params={paramsEvento(dadosConvite)} />
          {podeConvidar ? (
            <Link
              href={`/eventos/${evento.id}/convidar`}
              className={styles.botaoCompartilhar}
              aria-label="Convidar amigo"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="material-symbols-outlined" aria-hidden>
                person_add
              </span>
            </Link>
          ) : null}
        </div>
        <div className={`${styles.cardEventoRodape} ${styles.cardDetalheAcao}`}>
          <BotaoInscreverEvento
            id={evento.id}
            acesso={evento.acesso}
            linkIngresso={evento.linkIngresso}
            inscrito={evento.inscrito}
            participacao={evento.participacao}
            situacao={evento.situacao}
            motoclubeSigla={evento.motoclubeSigla}
          />
          {mostrarAvaliar || mostrarVerAvaliacao ? (
            <div className={styles.cardEventoAcoesExtra}>
              <Link
                href={`/eventos/${evento.id}/avaliar`}
                className={styles.botaoAvaliar}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  star
                </span>
                {mostrarVerAvaliacao ? "Ver avaliação" : "Avaliar"}
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
};
