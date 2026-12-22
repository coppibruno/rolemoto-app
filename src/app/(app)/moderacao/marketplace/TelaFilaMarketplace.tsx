"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CabecalhoMarketplace } from "@/app/(app)/marketplace/components/CabecalhoMarketplace";
import { nomeCategoria, useCategorias } from "@/app/(app)/marketplace/hooks/useCategorias";
import { marketplaceService } from "@/app/(app)/marketplace/services/marketplace.service";
import styles from "@/app/(app)/marketplace/marketplace.module.css";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { formatarKm, formatarPreco, quandoCurto } from "@/lib/marketplace/formato";
import {
  ROTULO_CONDICAO,
  ROTULO_ESTADO,
  ROTULO_MOTIVO_FILA,
  type ItemFilaAdmin,
} from "@/types/marketplace";

type Decisao = "aprovar" | "recusar" | "manter" | "tirar_do_ar";

/** SPEC 084 §4 — fila do admin: recusas e falhas da IA, edições recusadas e denúncias. */
export const TelaFilaMarketplace = () => {
  const { usuario, loading } = useAuth();
  const admin = usuario?.admin === true;
  const categorias = useCategorias(admin);
  const [itens, setItens] = useState<ItemFilaAdmin[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [recusa, setRecusa] = useState<{ item: ItemFilaAdmin; decisao: Decisao; motivo: string } | null>(null);

  const carregar = useCallback(async () => {
    try {
      setItens((await marketplaceService.fila()).itens);
      setErro(null);
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível carregar a fila.");
    }
  }, []);

  useEffect(() => {
    if (admin) void carregar();
  }, [admin, carregar]);

  if (loading) return <p className={styles.aviso}>Carregando…</p>;
  if (!admin) {
    return (
      <div className={styles.tela}>
        <CabecalhoMarketplace titulo="Moderação" hrefVoltar="/" />
        <p className={styles.aviso}>Apenas administradores.</p>
      </div>
    );
  }

  const decidir = async (item: ItemFilaAdmin, decisao: Decisao, categoria?: string, motivo = "") => {
    // O prompt nativo não funciona no WebView do Android: o motivo vem de uma folha própria.
    if ((decisao === "recusar" || decisao === "tirar_do_ar") && motivo.trim().length < 3) {
      setRecusa({ item, decisao, motivo: item.anuncio.moderacao?.veredito === "recusado" ? item.anuncio.moderacao.motivo ?? "" : "" });
      return;
    }
    setRecusa(null);
    try {
      await marketplaceService.decidir(item.anuncio.id, decisao, motivo.trim(), categoria);
      setItens((atual) => (atual ?? []).filter((i) => i.anuncio.id !== item.anuncio.id));
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível registrar a decisão.");
    }
  };

  return (
    <div className={styles.tela}>
      <CabecalhoMarketplace titulo="Fila do Marketplace" hrefVoltar="/" />
      {erro ? <p className={styles.erroTexto} role="alert">{erro}</p> : null}
      {itens === null && !erro ? <p className={styles.aviso}>Carregando…</p> : null}
      {itens && itens.length === 0 ? (
        <div className={styles.vazio}>
          <span className="material-symbols-outlined" aria-hidden>task_alt</span>
          <p>Nada para analisar.</p>
        </div>
      ) : null}
      {itens?.map((item) => {
        const { anuncio, vendedor } = item;
        const m = anuncio.moderacao;
        const denuncia = m?.motivoFila === "denuncia";
        const sugestao = m?.categoriaSugerida;
        return (
          <article key={anuncio.id} className={styles.cardFila}>
            <div className={styles.linhaFerramentas}>
              <span className={styles.seloInfo} style={{ background: "var(--secondary-container)", color: "#1c1917" }}>
                {m?.motivoFila ? ROTULO_MOTIVO_FILA[m.motivoFila] : "Fila"}
                {m?.denuncias ? ` · ${m.denuncias} denúncia(s)` : ""}
              </span>
              <span>{ROTULO_ESTADO[anuncio.estado]} · {quandoCurto(anuncio.atualizadoEm)}</span>
            </div>
            <div className={styles.fotosFila}>
              {anuncio.fotos.map((f) => (
                // eslint-disable-next-line @next/next/no-img-element
                <a key={f.path} href={f.url} target="_blank" rel="noreferrer"><img src={f.url} alt="" /></a>
              ))}
            </div>
            <Link href={`/marketplace/${anuncio.id}`} className={styles.linhaTitulo} style={{ color: "inherit" }}>
              {anuncio.titulo}
            </Link>
            <span className={styles.preco}>{formatarPreco(anuncio.preco)}</span>
            <span className={styles.meta}>
              {nomeCategoria(categorias, anuncio.categoria, anuncio.subcategoria)} · {anuncio.cidade}/{anuncio.uf}
            </span>
            <span className={styles.meta}>
              {anuncio.moto
                ? `${anuncio.moto.ano} · ${formatarKm(anuncio.moto.km)} · doc ${anuncio.moto.documentacao}`
                : anuncio.condicao
                  ? ROTULO_CONDICAO[anuncio.condicao]
                  : ""}
              {anuncio.marcaItem ? ` · ${anuncio.marcaItem}` : ""}
            </span>
            {anuncio.descricao ? <p className={styles.descricao}>{anuncio.descricao}</p> : null}
            <span className={styles.meta}>
              Vendedor:{" "}
              <Link href={`/perfil/${vendedor.uid}`} style={{ color: "var(--primary)" }}>{vendedor.nome}</Link>
            </span>
            {m && m.veredito !== "pendente" ? (
              <div className={styles.avisoCaixa}>
                <span className="material-symbols-outlined" aria-hidden>smart_toy</span>
                <span>
                  IA: {m.veredito}
                  {m.motivo ? ` — ${m.motivo}` : ""}
                  {m.modelo ? ` (${m.modelo})` : ""}
                  {sugestao ? ` · sugere a categoria ${nomeCategoria(categorias, sugestao)}` : ""}
                </span>
              </div>
            ) : null}
            <div className={styles.acoesLinha}>
              {denuncia || anuncio.estado !== "em_analise" ? (
                <>
                  <button type="button" className={styles.botaoSecundario} onClick={() => void decidir(item, "manter")}>
                    Manter
                  </button>
                  <button type="button" className={styles.botaoPerigo} onClick={() => void decidir(item, "tirar_do_ar")}>
                    Tirar do ar
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className={styles.botaoPrimario} onClick={() => void decidir(item, "aprovar")}>
                    Aprovar
                  </button>
                  <button type="button" className={styles.botaoPerigo} onClick={() => void decidir(item, "recusar")}>
                    Recusar
                  </button>
                </>
              )}
              {sugestao ? (
                <button
                  type="button"
                  className={styles.botaoSecundario}
                  onClick={() => void decidir(item, anuncio.estado === "em_analise" ? "aprovar" : "manter", sugestao)}
                >
                  Aprovar em {nomeCategoria(categorias, sugestao)}
                </button>
              ) : null}
            </div>
          </article>
        );
      })}

      {recusa ? (
        <div className={styles.folhaFundo} onClick={() => setRecusa(null)}>
          <div
            className={styles.folha}
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-recusa"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="titulo-recusa" className={styles.folhaTitulo}>
              {recusa.decisao === "tirar_do_ar" ? "Tirar do ar" : "Recusar anúncio"}
            </h2>
            <label className={styles.rotulo}>
              Motivo (o vendedor vai ver)
              <textarea
                className={styles.campo}
                style={{ minHeight: 80 }}
                value={recusa.motivo}
                maxLength={300}
                onChange={(e) => setRecusa({ ...recusa, motivo: e.target.value })}
              />
            </label>
            <div className={styles.linhaBotoes}>
              <button type="button" className={styles.botaoSecundario} onClick={() => setRecusa(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className={styles.botaoPerigo}
                disabled={recusa.motivo.trim().length < 3}
                onClick={() => void decidir(recusa.item, recusa.decisao, undefined, recusa.motivo)}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
