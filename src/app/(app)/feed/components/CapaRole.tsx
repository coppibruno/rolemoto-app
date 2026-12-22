"use client";

import type { RitmoRole, StatusRole } from "@/types/role";
import { SeloAoVivo } from "@/components/roles/SeloAoVivo";
import { BadgeKmCapa, BadgeCapa, CapaCard, estiloBadgeLabel } from "@/components/card/CapaCard";
import { formatarHorarioSaida } from "../formatar-horario";
import styles from "../feed.module.css";

type Props = {
  titulo: string;
  fotoCapaUrl: string;
  ritmo: RitmoRole;
  distanciaPartidaKm: number;
  distanciaRotaKm: number;
  dataHoraSaida: string;
  status?: StatusRole;
  /** Rolê fechado e piloto não aceito: só o dia, sem a hora. */
  saidaOculta?: boolean;
};

const classeBolinha = (ritmo: RitmoRole) => {
  if (ritmo === "tranquila") return styles.bolinhaTranquila;
  if (ritmo === "moderada") return styles.bolinhaModerada;
  return styles.bolinhaAgressiva;
};

const classeTexto = (ritmo: RitmoRole) => {
  if (ritmo === "tranquila") return styles.chipTranquila;
  if (ritmo === "moderada") return styles.chipModerada;
  return styles.chipAgressiva;
};

const labelRitmo = (ritmo: RitmoRole) =>
  ritmo.charAt(0).toUpperCase() + ritmo.slice(1);

export const CapaRole = ({
  titulo,
  fotoCapaUrl,
  ritmo,
  distanciaPartidaKm,
  distanciaRotaKm,
  dataHoraSaida,
  status,
  saidaOculta = false,
}: Props) => {
  const animacao =
    ritmo === "agressiva" ? styles.bolinhaPing : styles.bolinhaPulse;

  return (
    <CapaCard
      fotoUrl={fotoCapaUrl}
      iconePlaceholder="two_wheeler"
      baixa
      esmaecida={status === "encerrado"}
      titulo={titulo}
      badgeEsquerda={
        <>
          <BadgeCapa>
            <span className={`${styles.bolinhaBadge} ${classeBolinha(ritmo)} ${animacao}`} />
            <span className={`${estiloBadgeLabel} ${classeTexto(ritmo)}`}>
              {labelRitmo(ritmo)}
            </span>
          </BadgeCapa>
          <SeloAoVivo status={status} />
        </>
      }
      badgeDireita={
        <>
          <BadgeKmCapa
            icone="near_me"
            km={distanciaPartidaKm}
            label={
              saidaOculta
                ? `${distanciaPartidaKm} quilômetros até a rota`
                : `${distanciaPartidaKm} quilômetros até a partida`
            }
          />
          <BadgeKmCapa
            icone="route"
            km={distanciaRotaKm}
            label={`${distanciaRotaKm} quilômetros de rota`}
          />
        </>
      }
      subtitulo={
        <>
          <span className="material-symbols-outlined">schedule</span>
          {formatarHorarioSaida(dataHoraSaida, saidaOculta)}
        </>
      }
    />
  );
};
