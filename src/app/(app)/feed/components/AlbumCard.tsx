"use client";

import Link from "next/link";
import { CapaCard, BadgeKmCapa } from "@/components/card/CapaCard";
import { formatarPeriodoEvento } from "../formatar-horario";
import type { ItemFoto } from "../services/fotos.service";
import styles from "../feed.module.css";

/** SPEC 087 — um card por álbum: capa do evento, fotógrafo e Acessar. */
export const AlbumCard = ({ item }: { item: ItemFoto }) => {
  const { evento, fotografo } = item;
  const href = evento.tipo === "role" ? `/r/${evento.id}` : `/eventos/${evento.id}`;
  return (
    <article className={styles.card}>
      <Link
        href={href}
        className={styles.cardDetalheLink}
        aria-label={`Ver detalhes de ${evento.titulo}`}
      />
      <CapaCard
        fotoUrl={evento.capaUrl}
        iconePlaceholder={evento.tipo === "role" ? "two_wheeler" : "photo_camera"}
        titulo={evento.titulo}
        subtitulo={
          <>
            <span className="material-symbols-outlined">schedule</span>
            {formatarPeriodoEvento(evento.dataInicio, null)}
          </>
        }
        badgeEsquerda={null}
        badgeDireita={
          evento.distanciaKm !== null && Number.isFinite(evento.distanciaKm) ? (
            <BadgeKmCapa km={evento.distanciaKm} label={`${evento.distanciaKm} quilômetros`} />
          ) : null
        }
      />
      <div className={styles.cardCorpo}>
        {evento.cidade ? (
          <p className={styles.cardEventoEndereco}>
            <span className="material-symbols-outlined" aria-hidden>
              location_on
            </span>
            <span>{evento.cidade}</span>
          </p>
        ) : null}
        <div className={`${styles.albumRodape} ${styles.cardDetalheAcao}`}>
          {fotografo ? (
            <Link href={`/perfil/${fotografo.uid}`} className={styles.albumFotografo}>
              {fotografo.fotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotografo.fotoUrl} alt="" className={styles.albumAvatar} />
              ) : (
                <span className={styles.albumAvatar} aria-hidden />
              )}
              <span>{fotografo.apelido || "Fotógrafo"}</span>
            </Link>
          ) : null}
          <a
            href={`/a/${encodeURIComponent(item.albumId)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.albumAcessar}
          >
            Acessar
            <span className="material-symbols-outlined" aria-hidden>
              open_in_new
            </span>
          </a>
        </div>
      </div>
    </article>
  );
};
