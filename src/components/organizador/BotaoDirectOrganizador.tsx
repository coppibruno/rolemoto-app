"use client";

import { useState } from "react";
import {
  INSTAGRAM_ROLEMOTO,
  MENSAGEM_DIRECT_ORGANIZADOR,
  URL_DIRECT_ROLEMOTO,
  copiarMensagemDirect,
} from "@/lib/organizador";
import styles from "./organizador.module.css";

type Props = {
  /** Mostra a mensagem que vai ser colada (no fim do cadastro). */
  mostrarMensagem?: boolean;
};

/**
 * SPEC 080 — o Instagram não aceita texto pronto no Direct: o botão copia a
 * mensagem e abre a conversa com @rolemotobr; a pessoa só cola e envia.
 */
export const BotaoDirectOrganizador = ({ mostrarMensagem = false }: Props) => {
  const [copiou, setCopiou] = useState<boolean | null>(null);

  return (
    <div className={styles.direct}>
      {mostrarMensagem ? (
        <blockquote className={styles.mensagem}>{MENSAGEM_DIRECT_ORGANIZADOR}</blockquote>
      ) : null}
      <a
        className={styles.botaoDirect}
        href={URL_DIRECT_ROLEMOTO}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          void copiarMensagemDirect().then(setCopiou);
        }}
      >
        <span className="material-symbols-outlined" aria-hidden>
          send
        </span>
        Enviar mensagem para @{INSTAGRAM_ROLEMOTO}
      </a>
      <p className={styles.dica} role="status">
        {copiou === true
          ? "Mensagem copiada! É só colar no Direct e enviar."
          : copiou === false
            ? "Não deu para copiar. Escreva no Direct que você criou uma conta de organizador."
            : "A mensagem é copiada sozinha. No Instagram, é só colar e enviar."}
      </p>
    </div>
  );
};
