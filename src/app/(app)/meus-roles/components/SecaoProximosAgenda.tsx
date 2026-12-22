"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { MeuEventoGaragemItem, MeuRoleItem } from "@/types/meus-roles";
import { montarAgenda, SELO_LINHA_AGENDA } from "../agenda";
import styles from "../meus-roles.module.css";

type Props = {
  roles: readonly MeuRoleItem[];
  eventos: readonly MeuEventoGaragemItem[];
  carregando: boolean;
};

/** SPEC 091 AP9 — próximos compromissos numa lista só, por data, com o selo do tipo. */
export const SecaoProximosAgenda = ({ roles, eventos, carregando }: Props) => {
  const dias = useMemo(() => montarAgenda(roles, eventos), [roles, eventos]);

  if (dias.length === 0) {
    if (carregando) return null;
    return (
      <div className={styles.vazio} role="status">
        <span className={`material-symbols-outlined ${styles.vazioIcone}`} aria-hidden>
          event_busy
        </span>
        <h2 className={styles.vazioTitulo}>Você ainda não tem rolês marcados</h2>
        <p className={styles.vazioTexto}>Veja o que está rolando perto de você e entre num comboio.</p>
        <Link href="/explorar" className={styles.botaoVazio}>
          Ver rolês
        </Link>
      </div>
    );
  }

  return (
    <section className={styles.agenda} aria-label="Próximos">
      {dias.map((dia) => (
        <div key={dia.ymd} className={styles.agendaDia}>
          <h2 className={styles.agendaDiaTitulo}>{dia.rotulo}</h2>
          <ul className={styles.agendaLista}>
            {dia.linhas.map((linha) => (
              <li key={linha.chave}>
                <Link href={linha.href} className={styles.agendaLinha}>
                  <span className={styles.agendaHora}>{linha.hora}</span>
                  <span className={styles.agendaTitulo}>{linha.titulo}</span>
                  <span
                    className={`${styles.agendaSelo} ${
                      linha.tipo === "aguardando"
                        ? styles.agendaSeloAguardando
                        : linha.tipo === "evento" || linha.tipo === "ingresso"
                          ? styles.agendaSeloEvento
                          : ""
                    }`}
                  >
                    {linha.aoVivo ? "Ao vivo" : SELO_LINHA_AGENDA[linha.tipo]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
};
