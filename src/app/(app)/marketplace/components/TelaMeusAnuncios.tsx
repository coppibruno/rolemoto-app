"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import type { Anuncio, EstadoAnuncio } from "@/types/marketplace";
import { marketplaceService } from "../services/marketplace.service";
import { AvisoNaoLiberado } from "./AvisoNaoLiberado";
import { CabecalhoMarketplace } from "./CabecalhoMarketplace";
import { LinhaMeuAnuncio } from "./LinhaMeuAnuncio";
import styles from "../marketplace.module.css";

const ABAS: { id: string; rotulo: string; estados: EstadoAnuncio[] }[] = [
  { id: "ativo", rotulo: "Ativos", estados: ["ativo", "reservado"] },
  { id: "em_analise", rotulo: "Em análise", estados: ["em_analise"] },
  { id: "pausado", rotulo: "Pausados", estados: ["pausado"] },
  { id: "vendido", rotulo: "Vendidos", estados: ["vendido"] },
  { id: "expirado", rotulo: "Expirados", estados: ["expirado"] },
  { id: "recusado", rotulo: "Recusados", estados: ["recusado"] },
];

/** SPEC 084 — `/marketplace/meus-anuncios`: abas por estado e ações rápidas. */
export const TelaMeusAnuncios = () => {
  const { usuario, loading } = useAuth();
  const liberado = usuario?.marketplaceLiberado === true;
  const params = useSearchParams();
  const router = useRouter();
  const abaInicial = ABAS.some((a) => a.id === params.get("estado")) ? params.get("estado")! : "ativo";
  const [aba, setAba] = useState(abaInicial);
  const [anuncios, setAnuncios] = useState<Anuncio[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      setAnuncios((await marketplaceService.meusAnuncios()).anuncios);
      setErro(null);
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível carregar seus anúncios.");
    }
  }, []);

  useEffect(() => {
    if (liberado) void carregar();
  }, [liberado, carregar]);

  if (loading) return <p className={styles.aviso}>Carregando…</p>;
  if (!liberado) {
    return (
      <div className={styles.tela}>
        <CabecalhoMarketplace titulo="Meus anúncios" hrefVoltar="/marketplace" />
        <AvisoNaoLiberado />
      </div>
    );
  }

  const atual = ABAS.find((a) => a.id === aba) ?? ABAS[0];
  const lista = (anuncios ?? []).filter((a) => atual.estados.includes(a.estado));
  const contar = (estados: EstadoAnuncio[]) =>
    (anuncios ?? []).filter((a) => estados.includes(a.estado)).length;

  const executar = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      await carregar();
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível concluir.");
    }
  };

  return (
    <div className={styles.tela}>
      <CabecalhoMarketplace
        titulo="Meus anúncios"
        hrefVoltar="/marketplace"
        acoes={
          <Link href="/marketplace/novo" className={styles.botaoRedondo} aria-label="Novo anúncio">
            <span className="material-symbols-outlined" aria-hidden>add</span>
          </Link>
        }
      />
      <div className={styles.abas} role="tablist">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            className={`${styles.aba} ${aba === a.id ? styles.abaAtiva : ""}`}
            onClick={() => {
              setAba(a.id);
              router.replace(`/marketplace/meus-anuncios?estado=${a.id}`);
            }}
          >
            {a.rotulo}
            {anuncios ? ` (${contar(a.estados)})` : ""}
          </button>
        ))}
      </div>

      {erro ? <p className={styles.erroTexto} role="alert">{erro}</p> : null}
      {anuncios === null && !erro ? <p className={styles.aviso}>Carregando…</p> : null}
      {anuncios && lista.length === 0 ? (
        <div className={styles.vazio}>
          <span className="material-symbols-outlined" aria-hidden>inventory_2</span>
          <p>Nada por aqui.</p>
          {aba === "ativo" ? (
            <Link href="/marketplace/novo" className={styles.botaoPrimario}>Anunciar um item</Link>
          ) : null}
        </div>
      ) : null}

      {lista.map((a) => (
        <LinhaMeuAnuncio key={a.id} anuncio={a}>
          {a.estado === "recusado" ? (
            <Link href={`/marketplace/${a.id}/editar`} className={styles.botaoPrimario}>
              Editar e reenviar
            </Link>
          ) : null}
          {a.estado !== "vendido" && a.estado !== "expirado" && a.estado !== "recusado" ? (
            <Link href={`/marketplace/${a.id}/editar`} className={styles.botaoSecundario}>Editar</Link>
          ) : null}
          {a.estado === "ativo" ? (
            <button
              type="button"
              className={styles.botaoSecundario}
              onClick={() => void executar(() => marketplaceService.mudarEstado(a.id, "pausado"))}
            >
              Pausar
            </button>
          ) : null}
          {a.estado === "pausado" ? (
            <button
              type="button"
              className={styles.botaoSecundario}
              onClick={() => void executar(() => marketplaceService.mudarEstado(a.id, "ativo"))}
            >
              Reativar
            </button>
          ) : null}
          {["ativo", "reservado", "expirado"].includes(a.estado) ? (
            <button
              type="button"
              className={styles.botaoSecundario}
              onClick={() => void executar(() => marketplaceService.renovar(a.id))}
            >
              Renovar
            </button>
          ) : null}
        </LinhaMeuAnuncio>
      ))}
    </div>
  );
};
