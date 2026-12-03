"use client";

import Link from "next/link";
import { CabecalhoTelemetria } from "@/components/telemetria/CabecalhoTelemetria";
import styles from "@/components/telemetria/telemetria.module.css";
import {
  formatarConclusaoTelemetria,
  formatarDistancia,
  formatarDuracao,
} from "@/lib/telemetria/formatar-telemetria";
import { useTelemetriasDoRole } from "../hooks/useTelemetriasDoRole";

type Props = { roleId: string };

/** SPEC 072 CB1 — histórico das minhas gravações deste rolê. */
export const TelaTelemetriasDoRole = ({ roleId }: Props) => {
  const { itens, carregando, erro } = useTelemetriasDoRole(roleId);
  const voltar = `/roles/${encodeURIComponent(roleId)}/ao-vivo`;

  return (
    <div className={styles.tela}>
      <CabecalhoTelemetria titulo="Minhas gravações" hrefVoltar={voltar} />
      <div className={styles.conteudo}>
        {carregando ? <p className={styles.statusHint}>Carregando…</p> : null}
        {erro ? (
          <p className={styles.erro} role="alert">
            Não foi possível carregar as gravações.
          </p>
        ) : null}
        {!carregando && !erro && itens.length === 0 ? (
          <section className={styles.card}>
            <p className={styles.copyWeb}>Você ainda não gravou este rolê.</p>
            <Link
              href={`/gravar-role?roleId=${encodeURIComponent(roleId)}`}
              className={`${styles.ctaSecundario} ${styles.ctaNeutro}`}
            >
              Gravar este rolê
            </Link>
          </section>
        ) : null}
        {itens.map((item) => (
          <Link
            key={item.id}
            href={`/telemetria/${encodeURIComponent(item.id)}`}
            className={styles.card}
          >
            <strong>{item.titulo}</strong>
            <p className={styles.statusHint}>
              {formatarDistancia(item.distanciaKm)} · {formatarDuracao(item.tempoSegundos)} ·{" "}
              {formatarConclusaoTelemetria(item.encerradoEm)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
};
