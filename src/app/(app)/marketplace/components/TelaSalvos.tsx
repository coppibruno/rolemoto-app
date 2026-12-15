"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import type { Anuncio } from "@/types/marketplace";
import { marketplaceService } from "../services/marketplace.service";
import { AvisoNaoLiberado } from "./AvisoNaoLiberado";
import { CabecalhoMarketplace } from "./CabecalhoMarketplace";
import { CardAnuncio } from "./CardAnuncio";
import styles from "../marketplace.module.css";

/** SPEC 084 — `/marketplace/salvos`. O que saiu do ar some da lista, com aviso. */
export const TelaSalvos = () => {
  const { usuario, loading } = useAuth();
  const liberado = usuario?.marketplaceLiberado === true;
  const [dados, setDados] = useState<{ anuncios: Anuncio[]; foraDoAr: number } | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!liberado) return;
    marketplaceService.salvos().then(setDados).catch(() => setErro(true));
  }, [liberado]);

  if (loading) return <p className={styles.aviso}>Carregando…</p>;
  return (
    <div className={styles.tela}>
      <CabecalhoMarketplace titulo="Salvos" hrefVoltar="/marketplace" />
      {!liberado ? <AvisoNaoLiberado /> : null}
      {erro ? <p className={styles.erroTexto}>Não foi possível carregar os salvos.</p> : null}
      {liberado && !dados && !erro ? <p className={styles.aviso}>Carregando…</p> : null}
      {dados && dados.foraDoAr > 0 ? (
        <div className={styles.avisoCaixa}>
          <span className="material-symbols-outlined" aria-hidden>info</span>
          <span>
            {dados.foraDoAr === 1
              ? "1 anúncio que você salvou saiu do ar."
              : `${dados.foraDoAr} anúncios que você salvou saíram do ar.`}
          </span>
        </div>
      ) : null}
      {dados && dados.anuncios.length === 0 ? (
        <div className={styles.vazio}>
          <span className="material-symbols-outlined" aria-hidden>favorite</span>
          <p>Toque no ❤️ de um anúncio para guardar aqui.</p>
          <Link href="/marketplace" className={styles.botaoSecundario}>Ver anúncios</Link>
        </div>
      ) : null}
      <div className={styles.grade}>
        {dados?.anuncios.map((a) => <CardAnuncio key={a.id} anuncio={a} />)}
      </div>
    </div>
  );
};
