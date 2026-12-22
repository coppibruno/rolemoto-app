"use client";

import Link from "next/link";
import type { RoleFeedItem } from "@/types/role";
import { BlocoParticipantes } from "@/components/participantes/BlocoParticipantes";
import { BotaoParticipar } from "./BotaoParticipar";
import { CapaRole } from "./CapaRole";
import { OrganizadorRole } from "./OrganizadorRole";
import { RotaRole } from "./RotaRole";
import { BrasaoMotoclube } from "@/components/motoclube/BrasaoMotoclube";
import styles from "../feed.module.css";

type Props = {
  role: RoleFeedItem;
};

export const RoleCard = ({ role }: Props) => {
  const descricao = role.descricao.trim();
  const href = `/r/${role.id}`;

  return (
    <article
      className={`${styles.card} ${styles.cardRole} ${role.status === "encerrado" ? styles.cardEncerrado : ""}`}
    >
      <Link
        href={href}
        className={styles.cardDetalheLink}
        aria-label={`Ver detalhes de ${role.titulo}`}
      />
      <CapaRole
        titulo={role.titulo}
        fotoCapaUrl={role.fotoCapaUrl}
        ritmo={role.ritmo}
        distanciaPartidaKm={role.distanciaPartidaKm}
        distanciaRotaKm={role.distanciaRotaKm}
        dataHoraSaida={role.dataHoraSaida}
        status={role.status}
        saidaOculta={role.saidaOculta}
      />
      <div className={styles.cardCorpo}>
        <RotaRole
          localSaida={role.localSaida}
          destinoFinal={role.destinoFinal}
          dataHoraSaida={role.dataHoraSaida}
          totalParadas={role.totalParadas ?? 0}
          saidaOculta={role.saidaOculta}
        />
        {role.motoclube ? (
          <span className={styles.chipLocalizacaoAoVivo}>
            <BrasaoMotoclube motoclube={role.motoclube} />
            {role.soMembros ? `Rolê exclusivo do ${role.motoclube.sigla}` : `Rolê do ${role.motoclube.sigla}`}
          </span>
        ) : null}
        {role.localizacaoAoVivo ? (
          <span className={styles.chipLocalizacaoAoVivo}>
            <span className="material-symbols-outlined" aria-hidden>
              share_location
            </span>
            Localização ao vivo
          </span>
        ) : null}
        {descricao ? <p className={styles.descricao}>{descricao}</p> : null}
        <div className={`${styles.linhaOrganizacao} ${styles.cardDetalheAcao}`}>
          <OrganizadorRole criador={role.criador} />
          <BlocoParticipantes
            tipo="role"
            id={role.id}
            participantes={role.participantes}
          />
        </div>
        <div className={`${styles.cardAcoes} ${styles.cardDetalheAcao}`}>
          <BotaoParticipar
            id={role.id}
            criadorId={role.criadorId}
            acesso={role.acesso}
            participacao={role.minhaParticipacao}
          />
        </div>
      </div>
    </article>
  );
};
