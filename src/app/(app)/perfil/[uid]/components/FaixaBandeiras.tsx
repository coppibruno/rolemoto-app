"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MiniaturaBandeira } from "@/components/bandeiras/MiniaturaBandeira";
import { dataDaBandeira } from "@/components/bandeiras/BandeirasToque";
import type { BandeirasPerfil } from "@/types/bandeira";
import styles from "../perfil-publico.module.css";

type Props = {
  bandeiras: BandeirasPerfil | undefined;
  /** No próprio perfil, sem bandeiras aparece o convite para gravar (Q12). */
  proprio?: boolean;
};

type Item = { codigo: string; nome: string; primeiraVezEm: string };

/** No próprio perfil, o título leva às conquistas (SPEC 093 AB10). */
const Rotulo = ({ proprio }: { proprio: boolean }) =>
  proprio ? (
    <Link href="/perfil/conquistas" className={styles.selosRotulo}>
      Bandeiras
    </Link>
  ) : (
    <span className={styles.selosRotulo}>Bandeiras</span>
  );

/** Seção "Bandeiras": estados e países onde a pessoa rodou com telemetria (SPEC 090). */
export const FaixaBandeiras = ({ bandeiras, proprio = false }: Props) => {
  const [aberta, setAberta] = useState<string | null>(null);
  const estados = bandeiras?.estados ?? [];
  const paises = bandeiras?.paises ?? [];

  useEffect(() => {
    if (!aberta) return;
    const fechar = (e: Event) => {
      // Toque em bandeira ou no balão é tratado pelo próprio botão; qualquer outro fecha.
      if (!(e.target as Element | null)?.closest?.("[data-bandeira]")) setAberta(null);
    };
    document.addEventListener("pointerdown", fechar);
    return () => document.removeEventListener("pointerdown", fechar);
  }, [aberta]);

  if (estados.length === 0 && paises.length === 0) {
    if (!proprio) return null;
    return (
      <div className={styles.faixaSelos} aria-label="Bandeiras do piloto">
        <Rotulo proprio={proprio} />
        <p className={styles.bandeirasVazio}>Grave um rolê para ganhar sua primeira bandeira</p>
        <Link href="/gravar-role" className={styles.botaoGravarBandeira}>
          <span className="material-symbols-outlined" aria-hidden>
            fiber_manual_record
          </span>
          Gravar rolê
        </Link>
      </div>
    );
  }

  const linha = (rotulo: string, itens: Item[], tipo: "estado" | "pais") => {
    if (itens.length === 0) return null;
    const ativo = itens.find((b) => aberta === `${tipo}:${b.codigo}`);
    return (
      <div className={styles.linhaBandeiras}>
        <span className={styles.bandeirasRotulo}>
          {rotulo} ({itens.length})
        </span>
        <ul className={styles.listaBandeiras}>
          {itens.map((b) => {
            const id = `${tipo}:${b.codigo}`;
            const ativa = aberta === id;
            return (
              <li key={id} className={styles.itemBandeira}>
                <button
                  type="button"
                  data-bandeira
                  className={styles.botaoBandeira}
                  aria-expanded={ativa}
                  aria-label={b.nome}
                  onClick={() => setAberta(ativa ? null : id)}
                >
                  <MiniaturaBandeira codigo={b.codigo} nome={b.nome} />
                </button>
              </li>
            );
          })}
        </ul>
        {ativo ? (
          <span role="status" data-bandeira className={styles.balaoBandeira}>
            <strong>{ativo.nome}</strong>
            {dataDaBandeira(ativo.primeiraVezEm) ? <span>Primeira vez em {dataDaBandeira(ativo.primeiraVezEm)}</span> : null}
          </span>
        ) : null}
      </div>
    );
  };

  return (
    <div className={styles.faixaSelos} aria-label="Bandeiras do piloto">
      <Rotulo proprio={proprio} />
      {linha("Estados", estados, "estado")}
      {linha("Países", paises, "pais")}
    </div>
  );
};
