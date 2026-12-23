"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useMarketplaceNaoLidas } from "@/hooks/useMarketplaceNaoLidas";
import { rotuloRaio, totalFiltrosAtivos } from "@/lib/marketplace/formato";
import type { OrdemVitrine } from "@/types/marketplace";
import { useCategorias } from "../hooks/useCategorias";
import { useVitrine } from "../hooks/useVitrine";
import { AvisoNaoLiberado } from "./AvisoNaoLiberado";
import { CabecalhoMarketplace } from "./CabecalhoMarketplace";
import { CardAnuncio } from "./CardAnuncio";
import { SheetFiltros } from "./SheetFiltros";
import styles from "../marketplace.module.css";

/** SPEC 084 — `/marketplace`: busca, categorias, filtros, ordenação e grade. */
export const TelaVitrine = () => {
  const { usuario, loading } = useAuth();
  const liberado = usuario?.marketplaceLiberado === true;
  const categorias = useCategorias(liberado);
  const vitrine = useVitrine(liberado);
  const naoLidas = useMarketplaceNaoLidas(liberado);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const { filtros, setFiltros } = vitrine;
  const qtdFiltros = totalFiltrosAtivos(filtros);

  if (loading) return <p className={styles.aviso}>Carregando…</p>;
  if (!liberado) {
    return (
      <div className={styles.tela}>
        <CabecalhoMarketplace titulo="Marketplace" hrefVoltar="/" />
        <AvisoNaoLiberado />
      </div>
    );
  }

  const escolherCategoria = (id: string) =>
    setFiltros({
      ...filtros,
      categoria: filtros.categoria === id ? "" : id,
      subcategoria: "",
      marcaId: "",
      modeloId: "",
    });

  return (
    <div className={styles.tela}>
      <CabecalhoMarketplace
        titulo="Marketplace"
        hrefVoltar="/"
        acoes={
          <Link href="/marketplace/novo" className={`${styles.botaoPrimario} ${styles.botaoAnunciar}`}>
            <span className="material-symbols-outlined" aria-hidden>add</span>
            Anunciar
          </Link>
        }
      />

      <label className={styles.busca}>
        <span className="material-symbols-outlined" aria-hidden>search</span>
        <span className={styles.visuallyHidden}>Buscar no Marketplace</span>
        <input
          type="search"
          placeholder="Buscar moto, capacete, jaqueta…"
          value={filtros.q}
          enterKeyHint="search"
          onChange={(e) => setFiltros({ ...filtros, q: e.target.value })}
        />
      </label>

      <nav className={styles.atalhos} aria-label="Atalhos do Marketplace">
        <Link href="/marketplace/meus-anuncios" className={styles.atalho}>
          <span className="material-symbols-outlined" aria-hidden>inventory_2</span>
          Meus anúncios
        </Link>
        <Link href="/marketplace/salvos" className={styles.atalho}>
          <span className="material-symbols-outlined" aria-hidden>favorite</span>
          Salvos
        </Link>
        <Link href="/mensagens?secao=anuncios" className={styles.atalho}>
          <span className="material-symbols-outlined" aria-hidden>forum</span>
          Mensagens
          {naoLidas > 0 ? (
            <span className={styles.selo} aria-label={`${naoLidas} não lidas`}>{naoLidas}</span>
          ) : null}
        </Link>
      </nav>

      <div className={styles.chips} role="group" aria-label="Categorias">
        {categorias.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`${styles.chip} ${filtros.categoria === c.id ? styles.chipAtivo : ""}`}
            aria-pressed={filtros.categoria === c.id}
            onClick={() => escolherCategoria(c.id)}
          >
            <span className="material-symbols-outlined" aria-hidden style={{ fontSize: 18 }}>
              {c.icone}
            </span>
            {c.nome}
          </button>
        ))}
      </div>

      <div className={styles.linhaFerramentas}>
        <button
          type="button"
          className={`${styles.chip} ${qtdFiltros > 0 ? styles.chipAtivo : ""}`}
          onClick={() => setFiltrosAbertos(true)}
        >
          <span className="material-symbols-outlined" aria-hidden style={{ fontSize: 18 }}>tune</span>
          Filtros{qtdFiltros > 0 ? ` (${qtdFiltros})` : ""} · {rotuloRaio(filtros.raioKm)}
        </button>
        <label>
          <span className={styles.visuallyHidden}>Ordenar</span>
          <select
            value={filtros.ordem}
            onChange={(e) => setFiltros({ ...filtros, ordem: e.target.value as OrdemVitrine })}
          >
            <option value="recentes">Mais recentes</option>
            <option value="menor_preco">Menor preço</option>
            <option value="perto" disabled={!vitrine.ponto}>Mais perto</option>
          </select>
        </label>
      </div>

      {vitrine.erro ? (
        <div className={`${styles.avisoCaixa} ${styles.avisoErro}`} role="alert">
          <span className="material-symbols-outlined" aria-hidden>error</span>
          <span>
            {vitrine.erro}{" "}
            <button type="button" className={styles.botaoTexto} onClick={() => void vitrine.recarregar()}>
              Tentar de novo
            </button>
          </span>
        </div>
      ) : null}

      {!vitrine.carregando && !vitrine.erro && vitrine.anuncios.length === 0 ? (
        <div className={styles.vazio}>
          <span className="material-symbols-outlined" aria-hidden>search_off</span>
          <p>Nenhum anúncio por aqui com esses filtros.</p>
          <Link href="/marketplace/novo" className={styles.botaoPrimario}>Anunciar um item</Link>
        </div>
      ) : null}

      <div className={styles.grade}>
        {vitrine.anuncios.map((a) => (
          <CardAnuncio key={a.id} anuncio={a} />
        ))}
      </div>

      {vitrine.carregando ? <p className={styles.aviso}>Carregando…</p> : null}
      {vitrine.temMais && !vitrine.carregando ? (
        <button type="button" className={styles.botaoSecundario} onClick={() => void vitrine.carregarMais()}>
          Ver mais anúncios
        </button>
      ) : null}

      {filtrosAbertos ? (
        <SheetFiltros
          filtros={filtros}
          categorias={categorias}
          semLocalizacao={!vitrine.ponto}
          onFechar={() => setFiltrosAbertos(false)}
          onAplicar={(f) => {
            setFiltros(f);
            setFiltrosAbertos(false);
          }}
        />
      ) : null}
    </div>
  );
};
