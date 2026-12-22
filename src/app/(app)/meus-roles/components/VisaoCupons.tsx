"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FolhaCupom } from "@/app/(app)/locais/[id]/components/FolhaCupom";
import { diaQueLibera, janelaLongaOferta } from "@/lib/oferta-local";
import type { PeriodoCupons } from "@/types/oferta-local";
import { useAbrirCupomAgenda } from "../hooks/useAbrirCupomAgenda";
import { useCuponsAbertos } from "../hooks/useCuponsAbertos";
import { useCuponsDisponiveis } from "../hooks/useCuponsDisponiveis";
import {
  COPY_CUPONS,
  PERIODOS_CUPONS,
  formatarDistanciaCupom,
  formatarDataCupom,
  hrefNegocio,
} from "../cupons";
import { ListaCuponsUsados } from "./ListaCuponsUsados";
import styles from "../meus-roles.module.css";

type AbaCupons = "disponiveis" | "abertos" | "usados";

const ROTULO_ABA: Record<AbaCupons, string> = {
  disponiveis: COPY_CUPONS.abaDisponiveis,
  abertos: COPY_CUPONS.abaAbertos,
  usados: COPY_CUPONS.abaUsados,
};

/** SPEC 091 AP15 — "Meus cupons": o que está no ar agora e o que a pessoa já abriu. */
export const VisaoCupons = () => {
  const [aba, setAba] = useState<AbaCupons>("disponiveis");
  const disponiveis = useCuponsDisponiveis(aba === "disponiveis");
  const abertos = useCuponsAbertos(aba === "abertos");
  const recarregarListas = () => {
    disponiveis.recarregar();
    abertos.recarregar();
  };
  const folha = useAbrirCupomAgenda(recarregarListas);
  const sentinela = useRef<HTMLLIElement>(null);
  const { temMais, carregando, carregarMais } = abertos;

  useEffect(() => {
    const alvo = sentinela.current;
    if (aba !== "abertos" || !alvo || !temMais || carregando) return;
    const obs = new IntersectionObserver((entradas) => {
      if (entradas.some((e) => e.isIntersecting)) carregarMais();
    });
    obs.observe(alvo);
    return () => obs.disconnect();
  }, [aba, temMais, carregando, carregarMais, abertos.itens.length]);

  return (
    <section className={styles.cupons} aria-label={COPY_CUPONS.titulo}>
      <div className={styles.abasCupons} role="tablist" aria-label={COPY_CUPONS.titulo}>
        {(["disponiveis", "abertos", "usados"] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aba === id}
            className={aba === id ? `${styles.abaCupom} ${styles.abaCupomAtiva}` : styles.abaCupom}
            onClick={() => setAba(id)}
          >
            {ROTULO_ABA[id]}
          </button>
        ))}
      </div>

      {aba === "disponiveis" ? (
        <>
          {disponiveis.erro ? (
            <button type="button" className={styles.botaoVazio} onClick={disponiveis.recarregar}>
              {COPY_CUPONS.tentar}
            </button>
          ) : null}
          {disponiveis.carregando && disponiveis.itens.length === 0 ? (
            <p className={styles.cupomApoio} role="status">
              Carregando…
            </p>
          ) : null}
          {!disponiveis.carregando && !disponiveis.erro && disponiveis.itens.length === 0 ? (
            <div className={styles.vazio} role="status">
              <h2 className={styles.vazioTitulo}>{COPY_CUPONS.vazioDisponiveis}</h2>
              <p className={styles.vazioTexto}>{COPY_CUPONS.vazioDisponiveisCorpo}</p>
            </div>
          ) : null}
          <ul className={styles.listaCupons}>
            {disponiveis.itens.map((item) => (
              <li key={item.ofertaId}>
                <button
                  type="button"
                  className={item.liberaEm ? `${styles.linhaCupom} ${styles.linhaCupomEsgotado}` : styles.linhaCupom}
                  onClick={() =>
                    void folha.abrir({
                      localId: item.localId,
                      ofertaId: item.ofertaId,
                      titulo: item.titulo,
                      rotulo: item.rotulo,
                    })
                  }
                >
                  <span className={styles.linhaCupomTextos}>
                    <span className={styles.linhaCupomNome}>{item.localNome}</span>
                    <span className={styles.linhaCupomOferta}>{item.titulo}</span>
                  </span>
                  <span className={styles.linhaCupomLado}>
                    <strong className={styles.linhaCupomRotulo}>{item.rotulo}</strong>
                    {item.liberaEm ? (
                      <span className={styles.linhaCupomMeta}>Usado · volta em {diaQueLibera(item.liberaEm)}</span>
                    ) : item.distanciaKm !== null ? (
                      <span className={styles.linhaCupomMeta}>{formatarDistanciaCupom(item.distanciaKm)}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : aba === "usados" ? (
        <ListaCuponsUsados />
      ) : (
        <>
          <input
            type="search"
            className={styles.buscaCupons}
            placeholder={COPY_CUPONS.buscar}
            aria-label={COPY_CUPONS.buscar}
            value={abertos.busca}
            onChange={(e) => abertos.setBusca(e.target.value)}
          />
          <div className={styles.chipsCupons} role="group" aria-label="Período">
            {PERIODOS_CUPONS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={abertos.periodo === p.id}
                className={
                  abertos.periodo === p.id
                    ? `${styles.chipCupom} ${styles.chipCupomAtivo}`
                    : styles.chipCupom
                }
                onClick={() => abertos.setPeriodo(p.id as PeriodoCupons)}
              >
                {p.rotulo}
              </button>
            ))}
          </div>
          {abertos.erro ? (
            <button type="button" className={styles.botaoVazio} onClick={abertos.recarregar}>
              {COPY_CUPONS.tentar}
            </button>
          ) : null}
          {!abertos.carregando && !abertos.erro && abertos.itens.length === 0 ? (
            <div className={styles.vazio} role="status">
              <h2 className={styles.vazioTitulo}>{COPY_CUPONS.vazioAbertos}</h2>
              <p className={styles.vazioTexto}>{COPY_CUPONS.vazioAbertosCorpo}</p>
            </div>
          ) : null}
          <ul className={styles.listaCupons}>
            {abertos.itens.map((item) => (
              <li key={item.id}>
                {item.encerrada || item.foraDoHorario ? (
                  <div className={`${styles.linhaCupom} ${styles.linhaCupomEncerrada}`}>
                    <span className={styles.linhaCupomTextos}>
                      <Link href={hrefNegocio(item)} className={styles.linhaCupomNome}>
                        {item.localNome}
                      </Link>
                      <span className={styles.linhaCupomOferta}>{item.titulo}</span>
                    </span>
                    <span className={styles.linhaCupomLado}>
                      <strong className={styles.linhaCupomRotulo}>{item.rotulo}</strong>
                      <span className={styles.linhaCupomMeta}>
                        {item.foraDoHorario ? `Vale: ${janelaLongaOferta(item.foraDoHorario)}` : COPY_CUPONS.encerrada}
                      </span>
                      <span className={styles.linhaCupomMeta}>
                        {item.usado ? `${COPY_CUPONS.usado} · ` : ""}
                        {formatarDataCupom(item.abertoEm)}
                      </span>
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={styles.linhaCupom}
                    onClick={() =>
                      void folha.abrir({
                        localId: item.localId,
                        ofertaId: item.ofertaId,
                        titulo: item.titulo,
                        rotulo: item.rotulo,
                      })
                    }
                  >
                    <span className={styles.linhaCupomTextos}>
                      <span className={styles.linhaCupomNome}>{item.localNome}</span>
                      <span className={styles.linhaCupomOferta}>{item.titulo}</span>
                    </span>
                    <span className={styles.linhaCupomLado}>
                      <strong className={styles.linhaCupomRotulo}>{item.rotulo}</strong>
                      <span className={styles.linhaCupomMeta}>
                        {item.usado ? `${COPY_CUPONS.usado} · ` : ""}
                        {formatarDataCupom(item.abertoEm)}
                      </span>
                    </span>
                  </button>
                )}
              </li>
            ))}
            {abertos.temMais ? <li ref={sentinela} className={styles.cupomApoio} aria-hidden /> : null}
          </ul>
          {abertos.carregando ? (
            <p className={styles.cupomApoio} role="status">
              Carregando…
            </p>
          ) : null}
        </>
      )}

      {folha.alvo ? (
        <FolhaCupom
          localId={folha.alvo.localId}
          oferta={folha.alvo}
          cupom={folha.cupom}
          erro={folha.erro}
          onFechar={folha.fechar}
          onUsado={recarregarListas}
        />
      ) : null}
    </section>
  );
};
