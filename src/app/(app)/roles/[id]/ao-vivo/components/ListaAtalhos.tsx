"use client";

import Link from "next/link";
import { useState } from "react";
import { ModalParticipantes } from "@/components/participantes/ModalParticipantes";
import type { RoleAoVivo } from "@/types/role";
import { ATALHOS_AO_VIVO, type AtalhoAoVivo } from "../constants";
import styles from "../ao-vivo.module.css";

type Props = {
  dados: RoleAoVivo;
};

const visivel = (atalho: AtalhoAoVivo, dados: RoleAoVivo): boolean => {
  if (atalho.flag && !dados.flags[atalho.flag]) return false;
  if (atalho.soDepoisDoRole && dados.status !== "encerrado") return false;
  if (atalho.soDuranteORole && dados.status === "encerrado") return false;
  return true;
};

const Conteudo = ({ atalho }: { atalho: AtalhoAoVivo }) => (
  <>
    <span className={styles.atalhoIcone} aria-hidden>
      <span className="material-symbols-outlined">{atalho.icone}</span>
    </span>
    <span className={styles.atalhoTextos}>
      <span className={styles.atalhoRotulo}>{atalho.rotulo}</span>
      <span className={styles.atalhoDica}>{atalho.dica}</span>
    </span>
    <span className={`material-symbols-outlined ${styles.atalhoSeta}`} aria-hidden>
      chevron_right
    </span>
  </>
);

export const ListaAtalhos = ({ dados }: Props) => {
  const [participantesAbertos, setParticipantesAbertos] = useState(false);
  const roleId = dados.role.id;
  const atalhos = ATALHOS_AO_VIVO.filter((a) => visivel(a, dados));

  return (
    <nav aria-label="Atalhos do rolê">
      <ul className={styles.atalhos}>
        {atalhos.map((atalho) => {
          const classe = `${styles.atalho} ${atalho.destaque ? styles.atalhoDestaque : ""}`;
          return (
            <li key={atalho.id}>
              {atalho.href ? (
                <Link href={atalho.href(roleId)} className={classe}>
                  <Conteudo atalho={atalho} />
                </Link>
              ) : (
                <button
                  type="button"
                  className={classe}
                  onClick={() => setParticipantesAbertos(true)}
                >
                  <Conteudo atalho={atalho} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {participantesAbertos ? (
        <ModalParticipantes
          tipo="role"
          id={roleId}
          onFechar={() => setParticipantesAbertos(false)}
        />
      ) : null}
    </nav>
  );
};
