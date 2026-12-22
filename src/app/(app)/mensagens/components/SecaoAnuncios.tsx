"use client";

import Link from "next/link";
import { formatarPreco, quandoCurto } from "@/lib/marketplace/formato";
import type { ConversaMarketplace } from "@/types/marketplace";
import styles from "../mensagens.module.css";

type Props = {
  conversas: ConversaMarketplace[];
  erro: boolean;
  onTentar: () => void;
};

/** SPEC 092 AM12 — seção "Anúncios" da caixa única: as conversas de compra e venda do Marketplace. */
export const SecaoAnuncios = ({ conversas, erro, onTentar }: Props) => {
  if (!erro && conversas.length === 0) return null;
  return (
    <section id="anuncios" className={styles.secaoAnuncios} aria-labelledby="titulo-anuncios">
      <h2 id="titulo-anuncios" className={styles.secaoTitulo}>
        Anúncios
      </h2>
      {erro ? (
        <div className={styles.erro}>
          <p>Não foi possível carregar as conversas dos anúncios.</p>
          <button type="button" onClick={onTentar}>
            Tentar de novo
          </button>
        </div>
      ) : null}
      <ul className={styles.lista}>
        {conversas.map((c) => (
          <li key={c.id}>
            <Link
              href={`/marketplace/mensagens/${encodeURIComponent(c.id)}`}
              className={`${styles.linhaConversa} ${c.naoLida ? styles.linhaNaoLida : ""}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.anuncio.capaUrl || "/icons/icon-192.png"} alt="" className={styles.foto} />
              <span className={styles.textos}>
                <span className={styles.nome}>
                  {c.outro.nome} · {c.anuncio.titulo}
                </span>
                <span className={styles.trecho}>
                  {c.ultimaMensagemMinha ? "Você: " : ""}
                  {c.ultimaMensagemTexto} · {formatarPreco(c.anuncio.preco)}
                </span>
              </span>
              <span className={styles.quando}>{quandoCurto(c.ultimaMensagemEm)}</span>
              {c.naoLida ? <span className={styles.pontoNaoLida} aria-label="Não lida" /> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
