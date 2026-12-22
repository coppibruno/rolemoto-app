"use client";

import { useState } from "react";
import {
  INSTAGRAM_ROLEMOTO,
  MENSAGEM_DIRECT_ORGANIZADOR,
  URL_DIRECT_ROLEMOTO,
  copiarMensagemDirect,
  urlWhatsAppRolemoto,
} from "@/lib/organizador";
import styles from "./organizador.module.css";

type Props = {
  /** Mostra a mensagem que vai ser enviada (no fim do cadastro). */
  mostrarMensagem?: boolean;
  /** Texto do pedido (SPEC 091 AP5): cita o nome e o que foi pedido. */
  mensagem?: string;
};

/**
 * SPEC 080/091 — dois canais para agilizar a aprovação.
 * Instagram: não aceita texto pronto no Direct, então o botão copia a mensagem e
 * abre a conversa com @rolemotobr. WhatsApp: abre com o texto já preenchido.
 */
export const BotaoDirectOrganizador = ({
  mostrarMensagem = false,
  mensagem = MENSAGEM_DIRECT_ORGANIZADOR,
}: Props) => {
  const [copiou, setCopiou] = useState<boolean | null>(null);

  return (
    <div className={styles.direct}>
      {mostrarMensagem ? <blockquote className={styles.mensagem}>{mensagem}</blockquote> : null}
      <a
        className={styles.botaoWhatsapp}
        href={urlWhatsAppRolemoto(mensagem)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <span className="material-symbols-outlined" aria-hidden>
          chat
        </span>
        Enviar no WhatsApp
      </a>
      <a
        className={styles.botaoDirect}
        href={URL_DIRECT_ROLEMOTO}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          void copiarMensagemDirect(mensagem).then(setCopiou);
        }}
      >
        <span className="material-symbols-outlined" aria-hidden>
          send
        </span>
        Enviar no Direct de @{INSTAGRAM_ROLEMOTO}
      </a>
      <p className={styles.dica} role="status">
        {copiou === true
          ? "Mensagem copiada! É só colar no Direct e enviar."
          : copiou === false
            ? "Não deu para copiar. Escreva no Direct que você fez o pedido para publicar no app."
            : "No Instagram, a mensagem é copiada sozinha: é só colar e enviar. No WhatsApp ela já vai pronta."}
      </p>
    </div>
  );
};
