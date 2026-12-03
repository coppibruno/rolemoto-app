"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { FaixaSos } from "@/components/sos/FaixaSos";
import { FormEnvioSos } from "@/components/sos/FormEnvioSos";
import { COPY_SOS, urlAlertaSos } from "@/components/sos/constants";
import { useSosAbertos } from "@/components/sos/useSosAbertos";
import type { RoleAoVivo } from "@/types/role";
import { aoVivoService } from "../../services/ao-vivo.service";
import { CabecalhoSos } from "./CabecalhoSos";
import styles from "../../ao-vivo.module.css";

type Props = { roleId: string };

/** SPEC 073 (SOS6) — folha de envio. Só com rolê ao vivo e `config/sos.ativo`. */
export const TelaEnviarSos = ({ roleId }: Props) => {
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const [dados, setDados] = useState<RoleAoVivo | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    let cancelado = false;
    aoVivoService
      .buscar(roleId)
      .then((obtido) => {
        if (!cancelado) setDados(obtido);
      })
      .catch((falha) => {
        console.error(falha);
        if (cancelado) return;
        setErro(falha instanceof ApiError ? falha.message : COPY_SOS.erroCarregar);
      });
    return () => {
      cancelado = true;
    };
  }, [roleId, uid]);

  const disponivel = Boolean(dados && dados.status === "ao_vivo" && dados.flags.sos);
  const { abertos } = useSosAbertos(roleId, disponivel);

  return (
    <div className={styles.tela}>
      <CabecalhoSos titulo={COPY_SOS.titulo} roleId={roleId} />
      <div className={styles.corpo}>
        {!dados && !erro ? (
          <div className={styles.skeleton} aria-busy="true" aria-live="polite" />
        ) : null}
        {erro ? (
          <div className={styles.estado} role="alert">
            <span className="material-symbols-outlined" aria-hidden>
              error
            </span>
            <p className={styles.estadoTitulo}>{erro}</p>
          </div>
        ) : null}
        {dados && !disponivel ? (
          <div className={styles.estado} role="status">
            <span className="material-symbols-outlined" aria-hidden>
              sos
            </span>
            <p className={styles.estadoTitulo}>{COPY_SOS.foraDoAoVivo}</p>
          </div>
        ) : null}
        {dados && disponivel ? (
          <>
            <FaixaSos abertos={abertos} />
            <FormEnvioSos
              roleId={roleId}
              onEnviado={(resposta) => router.replace(urlAlertaSos(roleId, resposta.sos.id))}
            />
          </>
        ) : null}
      </div>
    </div>
  );
};
