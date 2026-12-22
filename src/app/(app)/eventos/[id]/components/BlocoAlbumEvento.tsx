"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ModalConfirmar } from "@/components/confirmar/ModalConfirmar";
import { useAuth } from "@/hooks/useAuth";
import { ehFotografo } from "@/lib/organizador";
import type { EventoDetalhe } from "@/types/evento";
import { eventoDetalheService } from "../services/evento-detalhe.service";
import styles from "../evento-detalhe.module.css";

type Props = {
  evento: EventoDetalhe;
  destacar: boolean;
  onMudou: () => void;
};

const dominioDe = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export const BlocoAlbumEvento = ({ evento, destacar, onMudou }: Props) => {
  const ref = useRef<HTMLElement>(null);
  const [url, setUrl] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [removendoId, setRemovendoId] = useState<string | null>(null);
  const [destaqueAtivo, setDestaqueAtivo] = useState(destacar);

  const { usuario } = useAuth();
  const temAlbum = evento.albuns.length > 0;
  // SPEC 093 AB4: fotógrafo vê o prazo de 60 dias em vez de o bloco sumir.
  const passouDoPrazo =
    ehFotografo(usuario) &&
    !evento.possoPublicarAlbum &&
    Date.parse(evento.dataHoraAbertura) < Date.now() - 60 * 24 * 60 * 60 * 1000;
  const mostrar = temAlbum || evento.possoPublicarAlbum || passouDoPrazo;

  useEffect(() => {
    if (!destacar || !ref.current) return;
    ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
    setDestaqueAtivo(true);
    const timer = window.setTimeout(() => setDestaqueAtivo(false), 2000);
    return () => window.clearTimeout(timer);
  }, [destacar]);

  if (!mostrar) return null;

  const adicionar = async () => {
    setErro(null);
    setOcupado(true);
    try {
      await eventoDetalheService.adicionarAlbum(evento.id, url);
      setUrl("");
      onMudou();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para adicionar o álbum");
    } finally {
      setOcupado(false);
    }
  };

  const remover = async (albumId: string) => {
    setErro(null);
    setOcupado(true);
    try {
      await eventoDetalheService.removerAlbum(evento.id, albumId);
      onMudou();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para remover o álbum");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section
      id="album-evento"
      ref={ref}
      className={`${styles.card} ${destaqueAtivo ? styles.blocoDestaque : ""}`}
      aria-labelledby="titulo-album-evento"
    >
      <h3 id="titulo-album-evento" className={styles.cardTitulo}>
        Álbum de fotos
      </h3>

      {temAlbum ? (
        <ul className={styles.lista}>
          {evento.albuns.map((album) => (
            <li key={album.id} className={styles.itemLista}>
              <a
                href={`/a/${encodeURIComponent(album.id)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.ctaExterno}
              >
                Abrir álbum · {dominioDe(album.url)}
              </a>
              {album.autor ? (
                <Link href={`/perfil/${album.autor.uid}`} className={styles.autorAlbum}>
                  {album.autor.fotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={album.autor.fotoUrl} alt="" className={styles.autorAlbumFoto} />
                  ) : null}
                  {album.autor.apelido}
                </Link>
              ) : null}
              {album.possoRemover ? (
                <button
                  type="button"
                  className={styles.linkSecundario}
                  disabled={ocupado}
                  aria-label="Remover álbum"
                  onClick={() => setRemovendoId(album.id)}
                >
                  Remover
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.texto}>Ainda sem link de álbum.</p>
      )}

      {passouDoPrazo ? (
        <p className={styles.texto}>Álbuns podem ser publicados até 60 dias depois do evento.</p>
      ) : null}

      {evento.possoPublicarAlbum && evento.albuns.length < 10 ? (
        <form
          className={styles.formAlbum}
          onSubmit={(e) => {
            e.preventDefault();
            void adicionar();
          }}
        >
          <label className={styles.campoAlbum}>
            <span className={styles.srOnly}>Link do álbum</span>
            <input
              type="url"
              inputMode="url"
              placeholder="https://…"
              value={url}
              disabled={ocupado}
              onChange={(e) => setUrl(e.target.value)}
              aria-label="Link do álbum"
            />
          </label>
          <button type="submit" className={styles.ctaExterno} disabled={ocupado || !url.trim()}>
            {ocupado ? "Salvando…" : "Adicionar álbum"}
          </button>
        </form>
      ) : null}

      {removendoId ? (
        <ModalConfirmar
          titulo="Remover este álbum?"
          corpo="O link some do evento. Quem tem o link do álbum continua acessando."
          onFechar={() => setRemovendoId(null)}
          acoes={[
            {
              rotulo: "Remover",
              perigo: true,
              onClick: () => {
                const id = removendoId;
                setRemovendoId(null);
                void remover(id);
              },
            },
            { rotulo: "Cancelar", onClick: () => setRemovendoId(null) },
          ]}
        />
      ) : null}

      {erro ? (
        <p className={styles.erroAlbum} role="alert">
          {erro}
        </p>
      ) : null}
    </section>
  );
};
