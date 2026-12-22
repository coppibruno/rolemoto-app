"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { ehFotografo } from "@/lib/organizador";
import { formatarPeriodoEvento } from "@/app/(app)/feed/formatar-horario";
import { STORAGE_ABA } from "@/app/(app)/feed/constants";
import {
  albumService,
  fotosService,
  type EventoPublicavel,
} from "@/app/(app)/feed/services/fotos.service";
import styles from "@/app/(app)/eventos-passados/eventos-passados.module.css";
import extra from "../publicar.module.css";

type Secoes = { passados: EventoPublicavel[]; proximos: EventoPublicavel[] };

/** SPEC 087 — `/fotos/publicar`: escolher o evento e colar o link do álbum. */
export const TelaPublicarAlbum = () => {
  const router = useRouter();
  const { usuario } = useAuth();
  const permitido = usuario?.admin === true || ehFotografo(usuario);
  const [busca, setBusca] = useState("");
  const [secoes, setSecoes] = useState<Secoes | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [ticket, setTicket] = useState(0);
  const [escolhido, setEscolhido] = useState<EventoPublicavel | null>(null);
  const [url, setUrl] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    if (!usuario || !permitido) {
      setCarregando(false);
      return;
    }
    let cancelado = false;
    setCarregando(true);
    setErro(null);
    const timer = window.setTimeout(() => {
      fotosService
        .eventosPublicaveis(busca)
        .then((dados) => {
          if (!cancelado) setSecoes(dados);
        })
        .catch(() => {
          if (!cancelado) setErro("Não foi possível carregar os eventos");
        })
        .finally(() => {
          if (!cancelado) setCarregando(false);
        });
    }, 300);
    return () => {
      cancelado = true;
      window.clearTimeout(timer);
    };
  }, [usuario, permitido, busca, ticket]);

  const publicar = async () => {
    if (!escolhido) return;
    setErroEnvio(null);
    setEnviando(true);
    try {
      await albumService.adicionar(escolhido.tipo, escolhido.id, url.trim());
      setOk(true);
      try {
        sessionStorage.setItem(STORAGE_ABA, "fotos");
      } catch {
        /* ignore */
      }
      // SPEC 091 AP11: o álbum recém-publicado aparece no evento (ou rolê).
      const destino =
        escolhido.tipo === "role"
          ? `/r/${encodeURIComponent(escolhido.id)}?album=1`
          : `/eventos/${encodeURIComponent(escolhido.id)}?album=1`;
      window.setTimeout(() => router.push(destino), 1200);
    } catch (e) {
      setErroEnvio(e instanceof Error ? e.message : "Não deu para publicar o álbum");
    } finally {
      setEnviando(false);
    }
  };

  const lista = (titulo: string, itens: EventoPublicavel[]) =>
    itens.length === 0 ? null : (
      <section aria-label={titulo}>
        <h2 className={extra.secao}>{titulo}</h2>
        <ul className={styles.lista}>
          {itens.map((item) => (
            <li key={`${item.tipo}-${item.id}`}>
              <button
                type="button"
                className={`${styles.cartao} ${extra.botaoCartao}`}
                onClick={() => {
                  setEscolhido(item);
                  setUrl("");
                  setErroEnvio(null);
                }}
              >
                {item.capaUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.capaUrl} alt="" className={styles.capa} />
                ) : (
                  <span className={styles.capaVazia} aria-hidden>
                    <span className="material-symbols-outlined">local_activity</span>
                  </span>
                )}
                <span className={styles.textos}>
                  <span className={styles.nome}>
                    {item.tipo === "role" ? "Rolê · " : ""}
                    {item.titulo}
                  </span>
                  <span className={styles.meta}>
                    {formatarPeriodoEvento(item.dataInicio, null)}
                    {item.cidade ? ` · ${item.cidade}` : ""}
                  </span>
                </span>
                {item.meusAlbuns > 0 ? (
                  <span className={`${styles.selo} ${styles.seloOk}`}>
                    Você publicou {item.meusAlbuns}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <div className={styles.tela}>
      <header className={styles.cabecalho}>
        <Link href="/explorar" className={styles.voltar} aria-label="Voltar ao Explorar">
          <span className="material-symbols-outlined">arrow_back</span>
        </Link>
        <h1 className={styles.titulo}>Publicar álbum</h1>
        <span className={styles.espaco} aria-hidden />
      </header>

      {usuario && !permitido ? (
        <p className={styles.apoio} role="status">
          Só fotógrafos aprovados publicam álbuns.{" "}
          <Link href="/perfil/organizador?fotografo=1" className={extra.link}>
            Peça acesso
          </Link>
        </p>
      ) : (
        <>
          <p className={styles.apoio}>
            Escolha o evento ou rolê e cole o link do álbum (Google Fotos, Drive, Instagram…).
          </p>
          <input
            type="search"
            className={extra.busca}
            placeholder="Buscar evento ou rolê"
            aria-label="Buscar evento ou rolê"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          {carregando ? <p className={styles.apoio}>Carregando…</p> : null}
          {erro ? (
            <p className={styles.erro} role="alert">
              {erro}{" "}
              <button type="button" onClick={() => setTicket((n) => n + 1)}>
                Tentar de novo
              </button>
            </p>
          ) : null}
          {secoes && !erro ? (
            <>
              {lista("Já aconteceram", secoes.passados)}
              {lista("Próximos", secoes.proximos)}
              {!carregando && secoes.passados.length === 0 && secoes.proximos.length === 0 ? (
                <p className={styles.vazio}>Nenhum evento ou rolê encontrado.</p>
              ) : null}
            </>
          ) : null}
        </>
      )}

      {escolhido ? (
        <div className={extra.fundo} role="dialog" aria-modal="true" aria-label="Link do álbum">
          <div className={extra.painel}>
            <h2 className={extra.painelTitulo}>{escolhido.titulo}</h2>
            <input
              type="url"
              inputMode="url"
              className={extra.busca}
              placeholder="https://…"
              aria-label="Link do álbum"
              value={url}
              disabled={enviando || ok}
              onChange={(e) => setUrl(e.target.value)}
              autoFocus
            />
            {erroEnvio ? (
              <p className={styles.erro} role="alert">
                {erroEnvio}
              </p>
            ) : null}
            {ok ? (
              <p className={extra.sucesso} role="status">
                Álbum publicado
              </p>
            ) : null}
            <div className={extra.acoes}>
              <button
                type="button"
                className={extra.secundario}
                disabled={enviando || ok}
                onClick={() => setEscolhido(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={extra.primario}
                disabled={enviando || ok || !url.trim()}
                onClick={() => void publicar()}
              >
                {enviando ? "Publicando…" : "Publicar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
