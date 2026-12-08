"use client";

import Link from "next/link";
import { eventoAceitaConvite } from "@/lib/evento-aberto";
import { ROTULO_PARTICIPACAO, horaOcultaEvento } from "@/lib/sigilo-saida";
import type { EventoFeedItem } from "@/types/evento";
import { LABELS_ACESSO_EVENTO } from "../constants";
import { formatarPeriodoEvento } from "../formatar-horario";
import { BotaoCompartilharEvento } from "./BotaoCompartilharEvento";
import { BotaoInscreverEvento } from "./BotaoInscreverEvento";
import { SeloMediaAvaliacoes } from "./SeloMediaAvaliacoes";
import styles from "../feed.module.css";

type Props = {
  evento: EventoFeedItem;
};

const eventoEncerrou = (evento: EventoFeedItem): boolean => {
  const limite = evento.dataHoraEncerramento ?? evento.dataHoraAbertura;
  return Date.parse(limite) <= Date.now();
};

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
  };

  return (
    <article className={styles.cardEvento}>
      <Link
        href={href}
        className={styles.cardDetalheLink}
        aria-label={`Ver detalhes de ${evento.titulo}`}
      />
      <div className={styles.cardEventoTopo}>
        <div className={styles.cardEventoInfo}>
          <div className={`${styles.cardEventoBadges} ${styles.cardDetalheAcao}`}>
            <span className={styles.badgeQuando}>
              {formatarPeriodoEvento(
                evento.dataHoraAbertura,
                evento.dataHoraEncerramento,
                evento.horarioOculto ? horaOcultaEvento(evento.participacao) : undefined,
              )}
            </span>
            {evento.participacao && evento.participacao !== "aberto" ? (
              <span className={styles.badgeRestrito}>
                <span className="material-symbols-outlined" aria-hidden>
                  lock
                </span>
                {ROTULO_PARTICIPACAO[evento.participacao]}
                {evento.motoclubeSigla && evento.participacao !== "fechado"
                  ? ` · ${evento.motoclubeSigla}`
                  : ""}
              </span>
            ) : null}
            {evento.recorrencia ? (
              <span className={styles.badgeQuando}>{evento.recorrencia.rotulo}</span>
            ) : null}
            <span className={styles.badgeAcesso}>
              {LABELS_ACESSO_EVENTO[evento.acesso]}
            </span>
            {evento.aoVivo ? (
              <Link
                href={
                  evento.localId
                    ? `/locais/${evento.localId}?stories=1`
                    : `/eventos/${evento.id}?stories=1`
                }
                className={styles.chipAoVivo}
              >
                Ao vivo
              </Link>
            ) : null}
            <SeloMediaAvaliacoes
              notaMedia={evento.notaMedia ?? 0}
              totalAvaliacoes={evento.totalAvaliacoes ?? 0}
              href={`/eventos/${evento.id}/avaliacoes`}
            />
            <BotaoCompartilharEvento dados={dadosConvite} />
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
          <h3 className={styles.cardEventoTitulo}>{evento.titulo}</h3>
          <p className={styles.cardEventoEndereco}>
            <span className="material-symbols-outlined" aria-hidden>
              location_on
            </span>
            <span>{evento.local.endereco}</span>
          </p>
        </div>
        <div className={styles.cardEventoThumb} aria-hidden>
          {evento.fotoCapaUrl ? (
            <img
              src={evento.fotoCapaUrl}
              alt=""
              className={styles.cardEventoThumbImg}
            />
          ) : (
            <span className="material-symbols-outlined">
              local_activity
            </span>
          )}
        </div>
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
    </article>
  );
};
