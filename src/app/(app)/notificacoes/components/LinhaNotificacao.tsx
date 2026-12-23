"use client";

import { Foto } from "@/components/fotos/Foto";
import { tempoRelativo } from "@/app/(app)/inicio/atividade-texto";
import { IconeBalao } from "@/components/icones/IconeBalao";
import type { NotificacaoInboxItem } from "@/types/notificacao";
import { iconeDoTipo } from "../constants";
import styles from "../notificacoes.module.css";

type Props = {
  item: NotificacaoInboxItem;
  onAbrir: (item: NotificacaoInboxItem) => void;
};

export const LinhaNotificacao = ({ item, onAbrir }: Props) => {
  const naoLida = !item.lida;
  const icone = iconeDoTipo(item.tipo);

  return (
    <li>
      <button
        type="button"
        className={`${styles.linha} ${naoLida ? styles.linhaNaoLida : ""} ${
          item.tipo === "clube_aviso" ? styles.linhaAviso : ""
        }`}
        onClick={() => onAbrir(item)}
      >
        {item.ator?.fotoUrl ? (
          <Foto
            className={styles.avatar}
            src={item.ator.fotoUrl}
            tamanho="mini"
            alt=""
            width={44}
            height={44}
          />
        ) : (
          <span className={styles.iconeTipo} aria-hidden>
            {icone === "chat_bubble" ? (
              <IconeBalao />
            ) : (
              <span className="material-symbols-outlined">{icone}</span>
            )}
          </span>
        )}
        <div className={styles.corpo}>
          <p className={styles.tituloLinha}>
            {item.tipo === "clube_aviso" ? "⚠️ " : ""}
            {item.title}
          </p>
          {item.body && item.body !== item.title ? (
            <p className={styles.corpoLinha}>{item.body}</p>
          ) : null}
        </div>
        <div className={styles.meta}>
          <span className={styles.tempo}>{tempoRelativo(item.createdAt)}</span>
          {naoLida ? <span className={styles.ponto} aria-label="Não lida" /> : null}
        </div>
      </button>
    </li>
  );
};
