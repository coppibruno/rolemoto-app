import Link from "next/link";
import { CreditoFoto } from "@/components/CreditoFoto";
import { BotaoAbrirMaps } from "@/components/maps/BotaoAbrirMaps";
import { FaixaOferta } from "@/components/oferta-local/FaixaOferta";
import { SeloParceiro } from "@/components/oferta-local/SeloParceiro";
import { BadgeCapa, CapaCard, estiloBadgeLabel } from "@/components/card/CapaCard";
import {
  ICONES_CATEGORIA_SERVICO,
  LABELS_CATEGORIA_SERVICO,
} from "@/lib/categoria-servico";
import { BotaoCompartilhar } from "@/components/compartilhar/BotaoCompartilhar";
import { paramsLocal } from "@/lib/compartilhar/params";
import { formatarHorarioLocal } from "@/lib/horario-local";
import type { ServicoItem } from "@/types/local";
import styles from "../../feed/feed.module.css";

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
      <CapaCard
        fotoUrl={servico.fotoFachadaUrl}
        iconePlaceholder={icone}
        titulo={servico.nome}
        subtitulo={
          <>
            <span className="material-symbols-outlined">schedule</span>
            {formatarHorarioLocal(servico)}
          </>
        }
        badgeEsquerda={
          <BadgeCapa>
            <span className={estiloBadgeLabel}>{label}</span>
            {oferta ? <SeloParceiro /> : null}
          </BadgeCapa>
        }
        badgeDireita={
          distancia ? (
            <BadgeCapa label={`A ${distancia}`}>
              <span className="material-symbols-outlined" aria-hidden>
                near_me
              </span>
              <span className={estiloBadgeLabel}>{distancia}</span>
            </BadgeCapa>
          ) : null
        }
        rodapeFoto={<CreditoFoto texto={servico.fotoAtribuicao} />}
      />
      <div className={styles.cardCorpo}>
        <p className={styles.cardLocalEndereco}>{servico.endereco}</p>
        {oferta ? <FaixaOferta oferta={oferta} /> : null}
        <div className={`${styles.cardDetalheAcao} ${styles.linhaAcoesServico}`}>
          <BotaoCompartilhar
            params={paramsLocal(
              {
                id: servico.id,
                nome: servico.nome,
                endereco: servico.endereco,
                categoria: servico.categoria,
                aberto24h: servico.aberto24h,
                horarios: servico.horarios,
                fotoUrl: servico.fotoFachadaUrl,
              },
              true,
            )}
          />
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
