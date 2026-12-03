import Link from "next/link";
import { CreditoFoto } from "@/components/CreditoFoto";
import { BotaoAbrirMaps } from "@/components/maps/BotaoAbrirMaps";
import { FaixaOferta } from "@/components/oferta-local/FaixaOferta";
import { SeloParceiro } from "@/components/oferta-local/SeloParceiro";
import {
  ICONES_CATEGORIA_SERVICO,
  LABELS_CATEGORIA_SERVICO,
} from "@/lib/categoria-servico";
import { formatarHorarioLocal } from "@/lib/horario-local";
import type { ServicoItem } from "@/types/local";
import styles from "../../locais/locais.module.css";
import stylesServicos from "../servicos.module.css";

type Props = {
  servico: ServicoItem;
};

const textoDistancia = (km: number | null): string | null => {
  if (km === null) return null;
  if (km < 1) return `${Math.max(100, Math.round(km * 10) * 100)} m`;
  return `${km.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km`;
};

export const ServicoCard = ({ servico }: Props) => {
  const oferta = servico.ofertaVigente ?? null;
  const distancia = textoDistancia(servico.distanciaKm);
  const label = LABELS_CATEGORIA_SERVICO[servico.categoria] ?? servico.categoria;
  const icone = ICONES_CATEGORIA_SERVICO[servico.categoria] ?? "build";

  return (
    <article className={styles.card}>
      <Link
        href={`/servicos/${servico.id}`}
        className={styles.cardDetalheLink}
        aria-label={`Ver detalhes de ${servico.nome}`}
      />
      <div className={styles.cardFoto}>
        {servico.fotoFachadaUrl ? (
          <img
            src={servico.fotoFachadaUrl}
            alt={`Fachada de ${servico.nome}`}
            className={styles.cardFotoImg}
          />
        ) : (
          <div className={styles.cardFotoPlaceholder} aria-hidden>
            <span className="material-symbols-outlined">{icone}</span>
          </div>
        )}
        <CreditoFoto texto={servico.fotoAtribuicao} />
        {oferta ? <SeloParceiro className={styles.seloParceiro} /> : null}
      </div>
      <div className={styles.cardCorpo}>
        <span className={styles.chipCategoria}>{label}</span>
        <h2 className={styles.cardNome}>{servico.nome}</h2>
        <p className={styles.cardEndereco}>{servico.endereco}</p>
        <p className={styles.cardHorario}>{formatarHorarioLocal(servico)}</p>
        {oferta ? <FaixaOferta oferta={oferta} /> : null}
        <div className={`${styles.cardRodape} ${styles.cardDetalheAcao}`}>
          <span className={stylesServicos.distancia}>{distancia ?? ""}</span>
          <BotaoAbrirMaps
            ponto={{
              lat: servico.lat,
              lng: servico.lng,
              endereco: servico.endereco,
              nome: servico.nome,
            }}
            href={servico.linkMaps.trim() || undefined}
          />
        </div>
      </div>
    </article>
  );
};
