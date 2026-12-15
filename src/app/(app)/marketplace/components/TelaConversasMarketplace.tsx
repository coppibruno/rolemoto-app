"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { formatarPreco, quandoCurto } from "@/lib/marketplace/formato";
import { ROTULO_ESTADO, type ConversaMarketplace } from "@/types/marketplace";
import { marketplaceService } from "../services/marketplace.service";
import { AvisoNaoLiberado } from "./AvisoNaoLiberado";
import { CabecalhoMarketplace } from "./CabecalhoMarketplace";
import styles from "../marketplace.module.css";

type Aba = "comprando" | "vendendo";
const POLLING_MS = 30_000;

/** SPEC 084 — `/marketplace/mensagens`: caixa separada do DM, abas Comprando / Vendendo. */
export const TelaConversasMarketplace = () => {
  const { usuario, loading } = useAuth();
  const liberado = usuario?.marketplaceLiberado === true;
  const [aba, setAba] = useState<Aba>("comprando");
  const [conversas, setConversas] = useState<ConversaMarketplace[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("aba");
    if (p === "vendendo") setAba("vendendo");
  }, []);

  const carregar = useCallback(async () => {
    try {
      setConversas((await marketplaceService.conversas(aba)).conversas);
      setErro(null);
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível carregar as conversas.");
    }
  }, [aba]);

  useEffect(() => {
    if (!liberado) return;
    setConversas(null);
    void carregar();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void carregar();
    }, POLLING_MS);
    return () => window.clearInterval(id);
  }, [liberado, carregar]);

  if (loading) return <p className={styles.aviso}>Carregando…</p>;
  if (!liberado) {
    return (
      <div className={styles.tela}>
        <CabecalhoMarketplace titulo="Mensagens" hrefVoltar="/marketplace" />
        <AvisoNaoLiberado />
      </div>
    );
  }

  return (
    <div className={styles.tela}>
      <CabecalhoMarketplace titulo="Mensagens do Marketplace" hrefVoltar="/marketplace" />
      <div className={styles.abas} role="tablist">
        {(["comprando", "vendendo"] as Aba[]).map((a) => (
          <button
            key={a}
            type="button"
            role="tab"
            aria-selected={aba === a}
            className={`${styles.aba} ${aba === a ? styles.abaAtiva : ""}`}
            onClick={() => setAba(a)}
          >
            {a === "comprando" ? "Comprando" : "Vendendo"}
          </button>
        ))}
      </div>

      {erro ? <p className={styles.erroTexto} role="alert">{erro}</p> : null}
      {conversas === null && !erro ? <p className={styles.aviso}>Carregando…</p> : null}
      {conversas && conversas.length === 0 ? (
        <div className={styles.vazio}>
          <span className="material-symbols-outlined" aria-hidden>forum</span>
          <p>
            {aba === "comprando"
              ? "Quando você tocar em \"Tenho interesse\" num anúncio, a conversa aparece aqui."
              : "Quando alguém se interessar pelos seus anúncios, a conversa aparece aqui."}
          </p>
        </div>
      ) : null}

      <div>
        {conversas?.map((c) => (
          <Link
            key={c.id}
            href={`/marketplace/mensagens/${c.id}`}
            className={`${styles.linhaConversa} ${c.naoLida ? styles.linhaConversaNaoLida : ""}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.anuncio.capaUrl || "/icons/icon-192.png"} alt="" className={`${styles.miniatura} ${styles.miniaturaPequena}`} />
            <span className={styles.linhaInfo}>
              <span className={styles.linhaTitulo}>
                {c.outro.nome} · {c.anuncio.titulo}
              </span>
              <span className={styles.meta}>
                {c.ultimaMensagemMinha ? "Você: " : ""}
                {c.ultimaMensagemTexto}
              </span>
              <span className={styles.meta}>
                {formatarPreco(c.anuncio.preco)}
                {c.anuncio.estado !== "ativo"
                  ? ` · ${c.anuncio.estado === "removido" ? "Removido" : ROTULO_ESTADO[c.anuncio.estado]}`
                  : ""}
                {" · "}
                {quandoCurto(c.ultimaMensagemEm)}
              </span>
            </span>
            {c.naoLida ? <span className={styles.pontoNaoLida} aria-label="Não lida" /> : null}
          </Link>
        ))}
      </div>
    </div>
  );
};
