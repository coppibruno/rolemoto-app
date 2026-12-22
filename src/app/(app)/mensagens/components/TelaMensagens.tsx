"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { COPY_CAIXA_VAZIA, COPY_CAIXA_VAZIA_BOTAO } from "../constants";
import { useCaixaMensagens } from "../hooks/useCaixaMensagens";
import { useConversasAnuncios } from "../hooks/useConversasAnuncios";
import { CabecalhoMensagens } from "./CabecalhoMensagens";
import { LinhaConversa } from "./LinhaConversa";
import { LinhaChatClube } from "./LinhaChatClube";
import { SecaoAnuncios } from "./SecaoAnuncios";
import styles from "../mensagens.module.css";

export const TelaMensagens = () => {
  const { firebaseUser, usuario } = useAuth();
  const caixa = useCaixaMensagens();
  const anuncios = useConversasAnuncios(usuario?.marketplaceLiberado === true);
  const totalAnuncios = anuncios.conversas?.length ?? 0;
  const meuUid = firebaseUser?.uid ?? "";

  // `/marketplace/mensagens` redireciona para `/mensagens?secao=anuncios`.
  const rolarParaAnuncios = anuncios.conversas !== null;
  useEffect(() => {
    if (!rolarParaAnuncios) return;
    if (new URLSearchParams(window.location.search).get("secao") !== "anuncios") return;
    document.getElementById("anuncios")?.scrollIntoView({ block: "start" });
  }, [rolarParaAnuncios]);

  return (
    <div className={styles.tela}>
      <CabecalhoMensagens titulo="Mensagens" hrefVoltar="/" />

      {caixa.carregando ? <p className={styles.aviso}>Carregando…</p> : null}
      {caixa.erro ? (
        <div className={styles.erro}>
          <p>{caixa.erro}</p>
          <button type="button" onClick={() => void caixa.recarregar()}>
            Tentar de novo
          </button>
        </div>
      ) : null}
      {caixa.clubes.length > 0 ? (
        <ul className={styles.lista} aria-label="Chats dos clubes">
          {caixa.clubes.map((clube) => (
            <li key={clube.clubeId}>
              <LinhaChatClube clube={clube} />
            </li>
          ))}
        </ul>
      ) : null}
      {!caixa.carregando && !caixa.erro && caixa.itens.length === 0 && caixa.clubes.length === 0 && totalAnuncios === 0 ? (
        <div className={styles.vazio}>
          <p>{COPY_CAIXA_VAZIA}</p>
          <Link href="/pilotos" className={styles.botaoVazio}>
            {COPY_CAIXA_VAZIA_BOTAO}
          </Link>
        </div>
      ) : null}
      {caixa.itens.length > 0 ? (
        <ul className={styles.lista}>
          {caixa.itens.map((conversa) => (
            <li key={conversa.id}>
              <LinhaConversa conversa={conversa} meuUid={meuUid} />
            </li>
          ))}
        </ul>
      ) : null}
      {anuncios.conversas !== null || anuncios.erro ? (
        <SecaoAnuncios
          conversas={anuncios.conversas ?? []}
          erro={anuncios.erro}
          onTentar={() => void anuncios.recarregar()}
        />
      ) : null}
      {caixa.temMais ? (
        <button
          type="button"
          className={styles.botaoMais}
          onClick={() => void caixa.carregarMais()}
          disabled={caixa.carregandoMais}
        >
          {caixa.carregandoMais ? "Carregando…" : "Ver mais"}
        </button>
      ) : null}
    </div>
  );
};
