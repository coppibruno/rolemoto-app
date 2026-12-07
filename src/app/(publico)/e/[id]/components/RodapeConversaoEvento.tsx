"use client";

import Link from "next/link";
import type { EventoPublico } from "@/types/evento-publico";
import { urlLoginComNext } from "@/lib/destino-pos-auth";
import { FaixaDataCancelada } from "@/components/evento/FaixaDataCancelada";
import { COPY_CTA, COPY_ENCERRADO, COPY_MICROCOPY } from "../constants";
import { useCtaConviteEvento } from "../hooks/useCtaConviteEvento";
import styles from "../../../r/[id]/convite-rota.module.css";

type Props = {
  evento: EventoPublico;
};

export const RodapeConversaoEvento = ({ evento }: Props) => {
  const cta = useCtaConviteEvento(evento);
  const convite = `/e/${evento.id}`;
  const nota = cta.encerrado ? COPY_ENCERRADO : cta.subtitulo ?? COPY_MICROCOPY;

  return (
    <footer className={styles.rodape}>
      <div className={styles.rodapeInner}>
        {evento.cancelada ? (
          <FaixaDataCancelada />
        ) : (
          <>
            <button
              type="button"
              className={styles.cta}
              onClick={cta.acionar}
              disabled={cta.encerrado || cta.disabled}
              aria-disabled={cta.encerrado || cta.disabled}
            >
              {cta.encerrado ? COPY_CTA : cta.label}
            </button>
            <p className={styles.nota}>{nota}</p>
          </>
        )}
        {!cta.mostrarLinksAuth || evento.cancelada ? null : (
          <div className={styles.linksAuth}>
            <Link href={urlLoginComNext(convite)}>
              Já tem conta? <span className={styles.linkDestaque}>Entrar</span>
            </Link>
            <Link href={urlLoginComNext(convite, true)}>Criar conta em 1 min</Link>
          </div>
        )}
      </div>
    </footer>
  );
};
