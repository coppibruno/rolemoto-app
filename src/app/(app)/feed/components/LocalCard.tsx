"use client";

import Link from "next/link";
import type { Local } from "@/types/local";
import { hrefCriarRoleComDestino } from "@/app/(app)/criar-role/destino-inicial";
import { urlAbrirMaps } from "@/lib/maps";
import { FaixaOferta } from "@/components/oferta-local/FaixaOferta";
import { SeloParceiro } from "@/components/oferta-local/SeloParceiro";
import { BadgeCapa, BadgeKmCapa, CapaCard, estiloBadgeLabel } from "@/components/card/CapaCard";
import {
  FACILIDADES_FEED,
  ICONES_CATEGORIA_LOCAL,
  LABELS_CATEGORIA_LOCAL,
} from "../constants";
import { SeloMediaAvaliacoes } from "./SeloMediaAvaliacoes";
import { BotaoCompartilhar } from "@/components/compartilhar/BotaoCompartilhar";
import { paramsLocal } from "@/lib/compartilhar/params";
import { BotaoFavoritarLocal } from "./BotaoFavoritarLocal";
import styles from "../feed.module.css";

type LocalCardItem = Local & {
  favorito?: boolean;
  /** Ausente em `/locais` sem ponto de referência. */
  distanciaKm?: number;
};

type Props = {
  local: LocalCardItem;
};

const textoHorario = (local: LocalCardItem) => {
  if (local.aberto24h) return "Aberto 24H";
  const hoje = new Date().getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  const dia = local.horarios.find((item) => item.dia === hoje);
  if (dia && !dia.fechado && dia.abertura && dia.fechamento) {
    return `${dia.abertura}–${dia.fechamento}`;
  }
  const qualquer = local.horarios.find(
    (item) => !item.fechado && item.abertura && item.fechamento
  );
  if (qualquer?.abertura && qualquer.fechamento) {
    return `${qualquer.abertura}–${qualquer.fechamento}`;
  }
  return null;
};

export const LocalCard = ({ local }: Props) => {
  const horario = textoHorario(local);
  const oferta = local.ofertaVigente ?? null;
  const facilidades = local.facilidades
    .map((valor) => FACILIDADES_FEED.find((item) => item.valor === valor))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .slice(0, 3);

  const hrefMaps =
    local.linkMaps.trim() ||
    urlAbrirMaps({
      lat: local.lat,
      lng: local.lng,
      endereco: local.endereco,
      nome: local.nome,
    });
  const hrefDetalhe = `/locais/${local.id}`;

  return (
    <article className={styles.card}>
      <Link
        href={hrefDetalhe}
        className={styles.cardDetalheLink}
        aria-label={`Ver detalhes de ${local.nome}`}
      />
      <CapaCard
        fotoUrl={local.fotoFachadaUrl}
        iconePlaceholder={ICONES_CATEGORIA_LOCAL[local.categoria]}
        titulo={local.nome}
        subtitulo={
          horario ? (
            <>
              <span className="material-symbols-outlined">
                {local.aberto24h ? "bolt" : "schedule"}
              </span>
              {horario}
            </>
          ) : null
        }
        badgeEsquerda={
          <BadgeCapa>
            <span className={estiloBadgeLabel}>
              {LABELS_CATEGORIA_LOCAL[local.categoria]}
            </span>
            {oferta ? <SeloParceiro /> : null}
          </BadgeCapa>
        }
        badgeDireita={
          typeof local.distanciaKm === "number" && Number.isFinite(local.distanciaKm) ? (
            <BadgeKmCapa km={local.distanciaKm} label={`${local.distanciaKm} quilômetros`} />
          ) : null
        }
      />
      <div className={styles.cardCorpo}>
      <div className={`${styles.cardLocalBadges} ${styles.cardDetalheAcao}`}>
        <p className={styles.cardLocalEndereco} style={{ flex: 1, minWidth: 0 }}>{local.endereco}</p>
        <SeloMediaAvaliacoes
          notaMedia={local.notaMedia ?? 0}
          totalAvaliacoes={local.totalAvaliacoes ?? 0}
          href={`/locais/${local.id}/avaliacoes`}
        />
        <BotaoFavoritarLocal
          localId={local.id}
          nome={local.nome}
          favoritoInicial={Boolean(local.favorito)}
        />
        <BotaoCompartilhar
          params={paramsLocal({
            id: local.id,
            nome: local.nome,
            endereco: local.endereco,
            categoria: local.categoria,
            aberto24h: local.aberto24h,
            horarios: local.horarios,
            fotoUrl: local.fotoFachadaUrl,
          })}
        />
      </div>

      {facilidades.length > 0 ? (
        <div className={styles.cardLocalChips}>
          {facilidades.map((item) => (
            <span key={item.valor} className={styles.chipFacilidade}>
              <span className="material-symbols-outlined" aria-hidden>
                {item.icone}
              </span>
              {item.label}
            </span>
          ))}
        </div>
      ) : null}

      {oferta ? <FaixaOferta oferta={oferta} /> : null}

      <div className={`${styles.cardLocalAcoes} ${styles.cardDetalheAcao}`}>
        <a
          href={hrefMaps}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.botaoRotaDireta}
        >
          <span className="material-symbols-outlined" aria-hidden>
            directions
          </span>
          <span>Maps</span>
        </a>
        <Link
          href={hrefCriarRoleComDestino({
            nome: local.nome,
            endereco: local.endereco,
            lat: local.lat,
            lng: local.lng,
          })}
          className={styles.botaoCriarRole}
          aria-label={`Criar rolê com destino ${local.nome}`}
        >
          <span className="material-symbols-outlined" aria-hidden>
            two_wheeler
          </span>
          Criar rolê
        </Link>
        <Link href={`/locais/${local.id}/avaliar`} className={styles.botaoAvaliar}>
          <span className="material-symbols-outlined" aria-hidden>
            star
          </span>
          Avaliar
        </Link>
      </div>
      </div>
    </article>
  );
};
