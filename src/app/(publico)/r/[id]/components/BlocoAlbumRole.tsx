"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ModalConfirmar } from "@/components/confirmar/ModalConfirmar";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { albumService } from "@/app/(app)/feed/services/fotos.service";
import type { AlbumEventoPublico } from "@/types/evento";
import styles from "../album-role.module.css";

type Detalhe = { albuns?: AlbumEventoPublico[]; possoPublicarAlbum?: boolean };

const dominioDe = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** SPEC 087 (estendida) — álbuns do rolê. Só para quem está logado. */
export const BlocoAlbumRole = ({ roleId }: { roleId: string }) => {
  const { firebaseUser, loading } = useAuth();
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null);
  const [url, setUrl] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [removendoId, setRemovendoId] = useState<string | null>(null);

  const carregar = useCallback(() => {
    api<Detalhe>(`/roles/${encodeURIComponent(roleId)}`)
      .then(setDetalhe)
      .catch(() => undefined);
  }, [roleId]);

  useEffect(() => {
    if (loading || !firebaseUser) return;
    carregar();
  }, [loading, firebaseUser, carregar]);

  const albuns = detalhe?.albuns ?? [];
  if (!detalhe || (albuns.length === 0 && !detalhe.possoPublicarAlbum)) return null;

  const acao = async (fn: () => Promise<unknown>, falha: string) => {
    setErro(null);
    setOcupado(true);
    try {
      await fn();
      setUrl("");
      carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : falha);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className={styles.bloco} aria-labelledby="titulo-album-role">
      <h3 id="titulo-album-role" className={styles.titulo}>
        Álbum de fotos
      </h3>
      <ul className={styles.lista}>
        {albuns.map((album) => (
          <li key={album.id} className={styles.item}>
            <a
              href={`/a/${encodeURIComponent(album.id)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.abrir}
            >
              Abrir álbum · {dominioDe(album.url)}
            </a>
            {album.autor ? (
              <Link href={`/perfil/${album.autor.uid}`} className={styles.autor}>
                {album.autor.apelido}
              </Link>
            ) : null}
            {album.possoRemover ? (
              <button
                type="button"
                className={styles.remover}
                disabled={ocupado}
                onClick={() => setRemovendoId(album.id)}
              >
                Remover
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {detalhe.possoPublicarAlbum && albuns.length < 10 ? (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            void acao(
              () => albumService.adicionar("role", roleId, url.trim()),
              "Não deu para adicionar o álbum",
            );
          }}
        >
          <input
            type="url"
            inputMode="url"
            placeholder="https://…"
            aria-label="Link do álbum"
            value={url}
            disabled={ocupado}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button type="submit" className={styles.abrir} disabled={ocupado || !url.trim()}>
            {ocupado ? "Salvando…" : "Adicionar álbum"}
          </button>
        </form>
      ) : null}
      {removendoId ? (
        <ModalConfirmar
          titulo="Remover este álbum?"
          corpo="O link some do rolê. Quem tem o link do álbum continua acessando."
          onFechar={() => setRemovendoId(null)}
          acoes={[
            {
              rotulo: "Remover",
              perigo: true,
              onClick: () => {
                const id = removendoId;
                setRemovendoId(null);
                void acao(
                  () => albumService.remover("role", roleId, id),
                  "Não deu para remover o álbum",
                );
              },
            },
            { rotulo: "Cancelar", onClick: () => setRemovendoId(null) },
          ]}
        />
      ) : null}
      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
    </section>
  );
};
