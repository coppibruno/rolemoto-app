"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Foto } from "@/components/fotos/Foto";
import styles from "../motoclubes.module.css";

/** Cabeçalho com voltar. `fallback` quando não há histórico. */
export const Cabecalho = ({
  titulo,
  fallback,
  direita,
  sobreCapa = false,
}: {
  titulo?: string;
  fallback: string;
  direita?: ReactNode;
  sobreCapa?: boolean;
}) => {
  const router = useRouter();
  const voltar = () => {
    if (window.history.length > 1) router.back();
    else router.push(fallback);
  };
  return (
    <header
      className={`${styles.cabecalho} ${sobreCapa ? styles.cabecalhoSobreCapa : ""}`}
    >
      <button
        type="button"
        className={`${styles.icone} ${sobreCapa ? styles.iconeSobreCapa : ""}`}
        aria-label="Voltar"
        onClick={voltar}
      >
        <span className="material-symbols-outlined" aria-hidden>
          arrow_back
        </span>
      </button>
      <h1 className={styles.tituloPagina}>{titulo ?? ""}</h1>
      {direita ?? <span className={styles.icone} aria-hidden />}
    </header>
  );
};

export const Avatar = ({
  fotoUrl,
  tamanho = 44,
}: {
  fotoUrl: string;
  tamanho?: 44 | 56;
}) => {
  const classe = tamanho === 56 ? styles.avatar56 : styles.avatar44;
  if (fotoUrl) {
    return (
      <Foto
        src={fotoUrl}
        tamanho="mini"
        alt=""
        className={classe}
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <span className={`${classe} ${styles.avatarVazio}`} aria-hidden>
      <span className="material-symbols-outlined">person</span>
    </span>
  );
};

/** Menu ⋮ que fecha ao tocar fora. */
export type ItemMenu = {
  rotulo: string;
  icone: string;
  onClick?: () => void;
  href?: string;
  perigo?: boolean;
};

export const MenuPontos = ({
  itens,
  sobreCapa = false,
  rotulo = "Mais opções",
}: {
  itens: ItemMenu[];
  sobreCapa?: boolean;
  rotulo?: string;
}) => {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fechar = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setAberto(false);
    };
    document.addEventListener("mousedown", fechar);
    return () => document.removeEventListener("mousedown", fechar);
  }, [aberto]);
  if (itens.length === 0) return <span className={styles.icone} aria-hidden />;
  return (
    <div className={styles.menuAncora} ref={ref}>
      <button
        type="button"
        className={`${styles.icone} ${sobreCapa ? styles.iconeSobreCapa : ""}`}
        aria-label={rotulo}
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        <span className="material-symbols-outlined" aria-hidden>
          more_vert
        </span>
      </button>
      {aberto ? (
        <div className={styles.menu} role="menu">
          {itens.map((item) =>
            item.href ? (
              <Link
                key={item.rotulo}
                href={item.href}
                role="menuitem"
                className={`${styles.menuItem} ${item.perigo ? styles.menuItemPerigo : ""}`}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  {item.icone}
                </span>
                {item.rotulo}
              </Link>
            ) : (
              <button
                key={item.rotulo}
                type="button"
                role="menuitem"
                className={`${styles.menuItem} ${item.perigo ? styles.menuItemPerigo : ""}`}
                onClick={() => {
                  setAberto(false);
                  item.onClick?.();
                }}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  {item.icone}
                </span>
                {item.rotulo}
              </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
};

/** Folha de confirmação simples. */
export const FolhaConfirmar = ({
  titulo,
  texto,
  confirmar,
  perigo = false,
  ocupado = false,
  onConfirmar,
  onFechar,
  children,
}: {
  titulo: string;
  texto?: string;
  confirmar: string;
  perigo?: boolean;
  ocupado?: boolean;
  onConfirmar: () => void;
  onFechar: () => void;
  children?: ReactNode;
}) => {
  // Esconde o menu inferior enquanto a folha está aberta: no iOS (backdrop-filter + teclado)
  // ele ficava por cima da folha e tampava o botão Salvar.
  useEffect(() => {
    document.body.setAttribute("data-folha-aberta", "");
    return () => document.body.removeAttribute("data-folha-aberta");
  }, []);
  return (
    <>
      <button
        type="button"
        className={styles.fundo}
        aria-label="Fechar"
        onClick={onFechar}
      />
      <div
        className={styles.folha}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
      >
        <h2 className={styles.folhaTitulo}>{titulo}</h2>
        {texto ? <p className={styles.texto}>{texto}</p> : null}
        {children}
        <div className={styles.acoes}>
          <button
            type="button"
            className={styles.botaoSecundario}
            onClick={onFechar}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={perigo ? styles.botaoPerigo : styles.botaoPrimario}
            disabled={ocupado}
            onClick={onConfirmar}
          >
            {ocupado ? "Aguarde…" : confirmar}
          </button>
        </div>
      </div>
    </>
  );
};

/** Toast que some sozinho. */
export const useToast = () => {
  const [texto, setTexto] = useState<string | null>(null);
  useEffect(() => {
    if (!texto) return;
    const id = window.setTimeout(() => setTexto(null), 2600);
    return () => window.clearTimeout(id);
  }, [texto]);
  const elemento = texto ? (
    <div className={styles.toast} role="status">
      {texto}
    </div>
  ) : null;
  return { mostrar: setTexto, elemento };
};
