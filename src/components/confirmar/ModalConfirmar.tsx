"use client";

import { useFocoModal } from "@/hooks/useFocoModal";
import styles from "./modal-confirmar.module.css";

export type AcaoModalConfirmar = {
  rotulo: string;
  onClick: () => void;
  /** Ação que perde dado: vermelha. */
  perigo?: boolean;
  /** Ação principal (laranja). */
  principal?: boolean;
  desabilitado?: boolean;
};

type Props = {
  titulo: string;
  corpo?: string;
  /** Da primeira (topo) à última. A última costuma ser "Cancelar". */
  acoes: AcaoModalConfirmar[];
  onFechar: () => void;
};

/** Confirmação padrão do app (SPEC 091 AP1/C6, SPEC 092 AM17). */
export const ModalConfirmar = ({ titulo, corpo, acoes, onFechar }: Props) => {
  const cartaoRef = useFocoModal(onFechar);
  return (
    <div className={styles.overlay} onClick={onFechar}>
      <div
        ref={cartaoRef}
        className={styles.cartao}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-confirmar"
        aria-describedby={corpo ? "corpo-modal-confirmar" : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="titulo-modal-confirmar" className={styles.titulo}>
          {titulo}
        </h2>
        {corpo ? (
          <p id="corpo-modal-confirmar" className={styles.corpo}>
            {corpo}
          </p>
        ) : null}
        <div className={styles.acoes}>
          {acoes.map((acao, i) => (
            <button
              key={acao.rotulo}
              type="button"
              disabled={acao.desabilitado}
              data-foco-inicial={i === acoes.length - 1 ? true : undefined}
              className={
                acao.perigo
                  ? styles.botaoPerigo
                  : acao.principal
                    ? styles.botaoPrimario
                    : styles.botaoSecundario
              }
              onClick={acao.onClick}
            >
              {acao.rotulo}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
