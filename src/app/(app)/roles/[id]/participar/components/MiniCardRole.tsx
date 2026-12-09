"use client";

import { useState } from "react";
import type { RoleDetalhe, RitmoRole } from "@/types/role";
import { ModalParticipantes } from "@/components/participantes/ModalParticipantes";
import { BotaoAbrirMaps } from "@/components/maps/BotaoAbrirMaps";
import { BlocoParadasRole } from "@/components/roles/BlocoParadasRole";
import { tituloLocal } from "@/lib/localizacao";
import { LOCAL_OCULTO, formatarHorarioSaida } from "@/app/(app)/feed/formatar-horario";
import { LABELS_RITMO_BADGE } from "../constants";
import styles from "../confirmacao-role.module.css";

type Props = {
  detalhe: RoleDetalhe;
};

const classeBadge = (ritmo: RitmoRole) => {
  if (ritmo === "tranquila") return styles.badgeTranquila;
  if (ritmo === "moderada") return styles.badgeModerada;
  return styles.badgeAgressiva;
};

export const MiniCardRole = ({ detalhe }: Props) => {
  const confirmados = detalhe.participantes.confirmados;
  const [listaAberta, setListaAberta] = useState(false);
  const oculta = detalhe.saidaOculta === true;
  const ponto = oculta ? LOCAL_OCULTO : tituloLocal(detalhe.localSaida);

  return (
    <div className={styles.miniCard}>
      <div className={styles.miniTopo}>
        <div className={styles.miniTituloWrap}>
          <span className="material-symbols-outlined">alt_route</span>
          <span className={styles.miniTitulo}>{detalhe.titulo}</span>
        </div>
        <span className={`${styles.miniBadge} ${classeBadge(detalhe.ritmo)}`}>
          {LABELS_RITMO_BADGE[detalhe.ritmo]}
        </span>
      </div>

      <div className={styles.miniDivisor} />

      <div className={styles.miniGrid}>
        <div className={styles.miniLinha}>
          <span className="material-symbols-outlined">schedule</span>
          <span className={styles.miniTexto}>
            {formatarHorarioSaida(detalhe.dataHoraSaida, oculta)}
          </span>
        </div>
        {confirmados > 0 ? (
          <button
            type="button"
            className={`${styles.miniLinha} ${styles.miniLinhaFim} ${styles.miniConfirmados}`}
            onClick={() => setListaAberta(true)}
            aria-label={`Ver ${confirmados} ${confirmados === 1 ? "confirmado" : "confirmados"}`}
          >
            <span className="material-symbols-outlined">group</span>
            <span className={styles.miniTexto}>
              {confirmados} {confirmados === 1 ? "confirmado" : "confirmados"}
            </span>
            <span className={`material-symbols-outlined ${styles.miniSeta}`} aria-hidden>
              chevron_right
            </span>
          </button>
        ) : (
          <div className={`${styles.miniLinha} ${styles.miniLinhaFim}`}>
            <span className="material-symbols-outlined">group</span>
            <span className={styles.miniTexto}>0 confirmados</span>
          </div>
        )}
        <div className={`${styles.miniLinha} ${styles.miniPonto}`}>
          <span className={`material-symbols-outlined ${styles.iconePonto}`}>
            pin_drop
          </span>
          <span className={styles.miniPontoTexto}>
            Ponto: <strong className={styles.pontoForte}>{ponto}</strong>
          </span>
          {oculta ? null : (
            <BotaoAbrirMaps
              ponto={detalhe.localSaida}
              variante="icone"
              label="Abrir ponto no Maps"
            />
          )}
        </div>
      </div>

      <div className={styles.miniDivisor} />
      <BlocoParadasRole roleId={detalhe.id} paradas={detalhe.paradas ?? []} />
      {listaAberta ? (
        <ModalParticipantes
          tipo="role"
          id={detalhe.id}
          onFechar={() => setListaAberta(false)}
        />
      ) : null}
    </div>
  );
};
