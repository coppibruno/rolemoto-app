"use client";

import Link from "next/link";
import { formatarDistancia, formatarDuracao } from "@/lib/telemetria/formatar-telemetria";
import { useCompartilhamentoAoVivo } from "./CompartilhamentoAoVivoProvider";
import type { RoleGravado } from "./finalizar-gravacao-role";
import {
  AVISO_GRAVADO_PENDENTE,
  AVISO_GRAVADO_PRIVADO,
  AVISO_ROLE_ENCERRADO,
  ROTULO_VER_TELEMETRIA,
  TITULO_ROLE_GRAVADO,
} from "./constants";
import styles from "./em-andamento.module.css";

type Props = {
  gravado: RoleGravado;
  onFechar: () => void;
};

/** Cartão do aviso (separado para ser exibido com dados de exemplo). */
export const CartaoRoleGravado = ({ gravado, onFechar: fecharGravado }: Props) => {
  const enviado = gravado.tipo === "enviado";
  const destino = enviado ? `/telemetria/${gravado.telemetriaId}` : "/gravar-role";

  return (
    <div className={styles.avisoGravado} data-banner-inferior role="status" aria-live="polite">
      <span className={`material-symbols-outlined ${styles.avisoGravadoIcone}`} aria-hidden>
        route
      </span>
      <div className={styles.corpo}>
        {gravado.motivo === "encerrado" ? (
          <span className={styles.detalhe}>{AVISO_ROLE_ENCERRADO(gravado.titulo)}</span>
        ) : null}
        <span className={styles.titulo}>{TITULO_ROLE_GRAVADO}</span>
        <span className={styles.metricas}>
          {formatarDistancia(gravado.distanciaKm)} · {formatarDuracao(gravado.tempoSegundos)}
        </span>
        <span className={styles.detalhe}>
          {enviado ? AVISO_GRAVADO_PRIVADO : AVISO_GRAVADO_PENDENTE}
        </span>
      </div>
      <div className={styles.acoesColuna}>
        <Link href={destino} className={styles.acaoPrimaria} onClick={fecharGravado}>
          {enviado ? ROTULO_VER_TELEMETRIA : "Abrir"}
        </Link>
        <button type="button" className={styles.acao} onClick={fecharGravado}>
          Fechar
        </button>
      </div>
    </div>
  );
};

/** Depois de finalizar (ou do rolê encerrar): mostra o que foi gravado e leva à telemetria. */
export const AvisoRoleGravado = () => {
  const { gravado, fecharGravado } = useCompartilhamentoAoVivo();
  if (!gravado) return null;
  return <CartaoRoleGravado gravado={gravado} onFechar={fecharGravado} />;
};
