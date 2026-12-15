"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MENSAGEM_PARADO_PELA_NOTIFICACAO } from "@/lib/telemetria/telemetria-gps.adapter";
import { useEmAndamento } from "../../components/em-andamento/EmAndamentoProvider";
import { useSessaoTelemetriaNativa } from "../hooks/useSessaoTelemetriaNativa";
import styles from "@/components/telemetria/telemetria.module.css";

export const AvisoSessaoTelemetria = () => {
  const pathname = usePathname();
  const { role: emAndamento } = useEmAndamento();
  const { sessao, resumoPendente, paradoPelaNotificacao, sincronizar } =
    useSessaoTelemetriaNativa();

  useEffect(() => {
    void sincronizar();
  }, [pathname, sincronizar]);

  if (pathname === "/gravar-role") return null;

  if (sessao) {
    // SPEC 076 CR7 — gravação de rolê já aparece no banner global.
    if (sessao.roleId && sessao.roleId === emAndamento?.id) return null;
    return (
      <div className={styles.banner} role="status" data-banner-inferior>
        <p className={styles.bannerTexto}>Gravação GPS em andamento</p>
        <Link href="/gravar-role" className={styles.bannerLink}>
          Abrir
        </Link>
      </div>
    );
  }

  if (!resumoPendente) return null;

  return (
    <div className={styles.banner} role="status" data-banner-inferior>
      <p className={styles.bannerTexto}>
        {paradoPelaNotificacao
          ? MENSAGEM_PARADO_PELA_NOTIFICACAO
          : "Passeio ainda não enviado"}
      </p>
      <Link href="/gravar-role" className={styles.bannerLink}>
        Abrir
      </Link>
    </div>
  );
};
