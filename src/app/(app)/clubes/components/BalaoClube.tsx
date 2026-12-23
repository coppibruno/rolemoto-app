"use client";

import Link from "next/link";
import { useRef, type PointerEvent } from "react";
import { Foto } from "@/components/fotos/Foto";
import { quandoMensagem } from "@/app/(app)/mensagens/conversa";
import { rotuloPapel } from "@/lib/motoclube";
import type { MensagemClube } from "@/types/motoclube";
import styles from "../chat-clube.module.css";

type Props = {
  mensagem: MensagemClube;
  minha: boolean;
  destacada: boolean;
  diretoria: boolean;
  podeApagar: boolean;
  podeCiente: boolean;
  onApagar: () => void;
  onCiente: () => void;
  onVerCientes: () => void;
};

const LONGO_MS = 500;

const hrefAnexo = (m: MensagemClube): string | null =>
  m.anexo ? (m.anexo.tipo === "role" ? `/r/${m.anexo.id}` : `/eventos/${m.anexo.id}`) : null;

/** Toque longo (ou botão direito) abre "Apagar" quando permitido. */
const useToqueLongo = (ativo: boolean, aoLongo: () => void) => {
  const timer = useRef<number | null>(null);
  const limpar = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      if (!ativo || e.button !== 0) return;
      limpar();
      timer.current = window.setTimeout(aoLongo, LONGO_MS);
    },
    onPointerUp: limpar,
    onPointerLeave: limpar,
    onPointerCancel: limpar,
    onPointerMove: limpar,
    onContextMenu: (e: React.MouseEvent) => {
      if (!ativo) return;
      e.preventDefault();
      aoLongo();
    },
  };
};

export const BalaoClube = ({
  mensagem: m,
  minha,
  destacada,
  diretoria,
  podeApagar,
  podeCiente,
  onApagar,
  onCiente,
  onVerCientes,
}: Props) => {
  const longo = useToqueLongo(podeApagar, onApagar);

  if (m.tipo === "sistema") {
    return (
      <p id={`msg-${m.id}`} className={styles.sistema}>
        {m.texto}
      </p>
    );
  }

  if (m.apagada) {
    return (
      <div id={`msg-${m.id}`} className={`${styles.linha} ${minha ? styles.linhaMinha : ""}`}>
        <p className={styles.apagada}>Mensagem apagada</p>
      </div>
    );
  }

  const hora = quandoMensagem(m.criadaEm);
  const rotuloAutor = m.autor
    ? `${m.autor.apelido || m.autor.nome}${
        m.autor.papel && (m.autor.papel !== "membro" || m.autor.cargo)
          ? ` · ${rotuloPapel(m.autor.papel, m.autor.cargo)}`
          : ""
      }`
    : "";
  // O toque longo no nome não abre "Apagar": ali o toque é do link.
  const autor =
    m.autor && rotuloAutor ? (
      <Link
        href={`/perfil/${m.autor.uid}`}
        className={styles.autor}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {rotuloAutor}
      </Link>
    ) : null;

  if (m.tipo === "aviso") {
    const href = hrefAnexo(m);
    return (
      <article
        id={`msg-${m.id}`}
        className={`${styles.aviso} ${destacada ? styles.destaque : ""}`}
        aria-label="Aviso do clube"
        {...longo}
      >
        <header className={styles.avisoTopo}>
          <span className={styles.avisoEtiqueta}>
            <span className={`material-symbols-outlined ${styles.iconeAviso}`} aria-hidden>
              campaign
            </span>
            Aviso
          </span>
          <span className={styles.hora}>{hora}</span>
        </header>
        {autor}
        <p className={styles.texto}>{m.texto}</p>
        {m.anexo && href ? (
          <Link href={href} className={styles.anexo}>
            {m.anexo.capaUrl ? <Foto src={m.anexo.capaUrl} tamanho="media" alt="" /> : null}
            <span className={styles.anexoTextos}>
              <span className={styles.anexoTipo}>{m.anexo.tipo === "role" ? "Rolê" : "Evento"}</span>
              <span className={styles.anexoTitulo}>{m.anexo.titulo}</span>
            </span>
            <span className="material-symbols-outlined" aria-hidden>
              chevron_right
            </span>
          </Link>
        ) : null}
        <footer className={styles.avisoRodape}>
          {m.cienteEu ? (
            <span className={styles.ciente}>Você está ciente ✓</span>
          ) : podeCiente ? (
            <button type="button" className={styles.botaoCiente} onClick={onCiente}>
              Ciente 👍
            </button>
          ) : null}
          {diretoria && m.totalCientes !== null && m.totalCientes !== undefined ? (
            <button type="button" className={styles.contadorCiente} onClick={onVerCientes}>
              Ciente: {m.totalCientes} de {Math.max((m.totalMembros ?? 1) - 1, 0)}
            </button>
          ) : null}
        </footer>
      </article>
    );
  }

  return (
    <div
      id={`msg-${m.id}`}
      className={`${styles.linha} ${minha ? styles.linhaMinha : ""} ${destacada ? styles.destaque : ""}`}
    >
      <div
        className={`${mensagemBalao(minha)}`}
        {...longo}
      >
        {!minha ? autor : null}
        <p className={styles.texto}>{m.texto}</p>
        <span className={styles.hora}>{hora}</span>
      </div>
    </div>
  );
};

const mensagemBalao = (minha: boolean): string =>
  `${styles.balao} ${minha ? styles.balaoMeu : ""}`;
