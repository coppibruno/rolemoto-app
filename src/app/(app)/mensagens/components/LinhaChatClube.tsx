import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import type { ChatClubeResumo } from "@/types/motoclube";
import { quandoMensagem } from "../conversa";
import styles from "../mensagens.module.css";

/** SPEC 086 §7.5 — chat fixo do clube no topo de Mensagens. Sem apagar nem arquivar. */
export const LinhaChatClube = ({ clube }: { clube: ChatClubeResumo }) => {
  const naoLida = clube.naoLidas > 0;
  return (
    <Link
      href={`/clubes/${encodeURIComponent(clube.clubeId)}/chat`}
      className={`${styles.linhaConversa} ${naoLida ? styles.linhaNaoLida : ""} ${
        clube.arquivado ? styles.linhaArquivada : ""
      }`}
    >
      {clube.brasaoUrl ? (
        <Foto src={clube.brasaoUrl} tamanho="mini" alt="" className={styles.foto} referrerPolicy="no-referrer" />
      ) : (
        <span className={`${styles.foto} ${styles.fotoVazia}`} aria-hidden>
          <span className="material-symbols-outlined">groups</span>
        </span>
      )}
      <span className={styles.textos}>
        <span className={styles.nome}>
          {clube.nome}
          <span className={styles.seloClube}>{clube.arquivado ? "Arquivado" : clube.tipo === "grupo" ? "Grupo" : "Motoclube"}</span>
        </span>
        <span className={styles.trecho}>{clube.ultimaMensagemTexto || "Sem mensagens ainda"}</span>
      </span>
      <span className={styles.quando}>
        {clube.silenciado ? (
          <span className="material-symbols-outlined" aria-label="Silenciado" style={{ fontSize: 16 }}>
            notifications_off
          </span>
        ) : null}
        {clube.ultimaMensagemEm ? quandoMensagem(clube.ultimaMensagemEm) : ""}
      </span>
      {naoLida ? (
        <span className={styles.contadorClube} aria-label={`${clube.naoLidas} novas`}>
          {clube.naoLidas >= 99 ? "99+" : clube.naoLidas}
        </span>
      ) : null}
    </Link>
  );
};
