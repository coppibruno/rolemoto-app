"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Foto } from "@/components/fotos/Foto";
import { useCamadaCheia } from "@/app/(app)/stories/camada-cheia";
import type { PessoaCurtiu } from "@/types/atividade";
import { curtidasService } from "./curtidas.service";
import styles from "./curtidas.module.css";

type Props = {
  /** Id da atividade; foto = `foto_{postId}`. */
  atividadeId: string;
  onFechar: () => void;
};

export const FolhaCurtidas = ({ atividadeId, onFechar }: Props) => {
  useCamadaCheia(true);
  const [montado, setMontado] = useState(false);
  const [itens, setItens] = useState<PessoaCurtiu[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const emVoo = useRef(false);

  const carregar = useCallback(
    async (depoisDe: string | null) => {
      if (emVoo.current) return;
      emVoo.current = true;
      setCarregando(true);
      setErro(false);
      try {
        const pagina = await curtidasService.pagina(atividadeId, depoisDe);
        setItens((atual) => (depoisDe ? [...atual, ...pagina.itens] : pagina.itens));
        setCursor(pagina.proximoCursor);
      } catch {
        setErro(true);
      } finally {
        emVoo.current = false;
        setCarregando(false);
      }
    },
    [atividadeId],
  );

  useEffect(() => {
    setMontado(true);
    void carregar(null);
  }, [carregar]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFechar();
    };
    document.addEventListener("keydown", onEsc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onEsc);
      document.body.style.overflow = prev;
    };
  }, [onFechar]);

  if (!montado) return null;

  return createPortal(
    <>
      <button
        type="button"
        className={styles.fundo}
        aria-label="Fechar curtidas"
        onClick={onFechar}
      />
      <div className={styles.folha} role="dialog" aria-modal="true" aria-label="Curtidas">
        <button type="button" className={styles.alca} aria-label="Fechar" onClick={onFechar} />
        <h2 className={styles.titulo}>Curtidas</h2>
        {!carregando && !erro && itens.length === 0 ? (
          <p className={styles.aviso}>Ninguém para mostrar aqui</p>
        ) : null}
        {erro ? (
          <div className={styles.aviso}>
            <p>Não foi possível carregar as curtidas.</p>
            <button type="button" className={styles.mais} onClick={() => void carregar(cursor)}>
              Tentar de novo
            </button>
          </div>
        ) : null}
        <ul className={styles.lista}>
          {itens.map((pessoa) => (
            <li key={pessoa.uid}>
              <Link
                href={`/perfil/${encodeURIComponent(pessoa.uid)}`}
                className={styles.linha}
                onClick={onFechar}
              >
                {pessoa.fotoUrl ? (
                  <Foto
                    src={pessoa.fotoUrl}
                    tamanho="mini"
                    alt=""
                    className={styles.foto}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className={styles.foto} aria-hidden />
                )}
                <span className={styles.apelido}>@{pessoa.apelido || "piloto"}</span>
              </Link>
            </li>
          ))}
        </ul>
        {carregando ? <p className={styles.aviso}>Carregando…</p> : null}
        {!carregando && !erro && cursor ? (
          <button type="button" className={styles.mais} onClick={() => void carregar(cursor)}>
            Ver mais
          </button>
        ) : null}
      </div>
    </>,
    document.body,
  );
};
