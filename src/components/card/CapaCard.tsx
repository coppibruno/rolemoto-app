import type { ReactNode } from "react";
import { Foto } from "@/components/fotos/Foto";
import { classeFundoCapa, classeImagemInteira, estiloFundoCapa } from "@/components/capa/capa-inteira";
import styles from "./capa-card.module.css";

type Props = {
  fotoUrl: string | null | undefined;
  /** Ícone (Material Symbols) quando não há foto. */
  iconePlaceholder: string;
  titulo: string;
  /** Linha sob o título (horário, período…). */
  subtitulo?: ReactNode;
  /** Sobre o título, ex.: "Ao vivo". */
  seloSobreTitulo?: ReactNode;
  badgeEsquerda?: ReactNode;
  badgeDireita?: ReactNode;
  /** Rodapé da foto, ex.: `CreditoFoto`. */
  rodapeFoto?: ReactNode;
  /** Encerrado: foto em tom neutro. */
  esmaecida?: boolean;
  /** Flyer inteiro sobre fundo desfocado (SPEC 091 AP10, Q24). */
  inteira?: boolean;
  /** Capa mais baixa (SPEC 093 AB9: card de rolê, 2 ou 3 por tela). */
  baixa?: boolean;
};

/** SPEC 085 — capa comum dos cards de Rolê, Evento, Local e Serviço (foto + degradê + título). */
export const CapaCard = ({
  fotoUrl,
  iconePlaceholder,
  titulo,
  subtitulo,
  seloSobreTitulo,
  badgeEsquerda,
  badgeDireita,
  rodapeFoto,
  esmaecida = false,
  inteira = false,
  baixa = false,
}: Props) => (
  <div
    className={`${styles.capa} ${esmaecida ? styles.esmaecida : ""} ${rodapeFoto ? styles.comCredito : ""} ${inteira && fotoUrl ? classeFundoCapa : ""} ${baixa ? styles.baixa : ""}`}
    style={inteira && fotoUrl ? estiloFundoCapa(fotoUrl) : undefined}
  >
    {fotoUrl ? (
      <Foto
        src={fotoUrl}
        tamanho="media"
        alt=""
        loading="lazy"
        className={`${styles.capaImg} ${inteira ? classeImagemInteira : ""}`}
      />
    ) : (
      <div className={styles.capaPlaceholder} aria-hidden>
        <span className="material-symbols-outlined">{iconePlaceholder}</span>
      </div>
    )}
    <div className={styles.capaScrim} />
    {badgeEsquerda ? <div className={styles.badgeEsq}>{badgeEsquerda}</div> : null}
    {badgeDireita ? <div className={styles.badgeDir}>{badgeDireita}</div> : null}
    <div className={styles.capaTitulos}>
      {seloSobreTitulo}
      <span className={styles.capaTitulo}>{titulo}</span>
      {subtitulo ? <span className={styles.capaHorario}>{subtitulo}</span> : null}
    </div>
    {rodapeFoto}
  </div>
);

/** Pílula sobre a foto (selos do canto). */
export const BadgeCapa = ({ children, label }: { children: ReactNode; label?: string }) => (
  <div className={styles.badge} aria-label={label}>
    {children}
  </div>
);

/** Distância em km no canto direito da capa. */
export const BadgeKmCapa = ({
  icone = "near_me",
  km,
  label,
}: {
  icone?: string;
  km: number | string;
  label: string;
}) => (
  <BadgeCapa label={label}>
    <span className="material-symbols-outlined" aria-hidden>
      {icone}
    </span>
    <span className={styles.badgeKm} aria-hidden>
      {km} km
    </span>
  </BadgeCapa>
);

export const estiloBadgeLabel = styles.badgeLabel;
export const estiloInterativo = styles.interativo;
