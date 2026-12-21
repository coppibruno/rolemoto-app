"use client";

import { useEffect, useState } from "react";
import { MiniaturaBandeira } from "./MiniaturaBandeira";
import styles from "./bandeiras-toque.module.css";

export type BandeiraToque = { codigo: string; nome: string; primeiraVezEm?: string };

type Props = {
  bandeiras: BandeiraToque[];
  /** Altura da bandeirinha em px. */
  altura?: number;
  /** Quantas aparecem antes do botão "+N" (padrão: todas). */
  max?: number;
  /** Chamado ao tocar em "+N". */
  onMais?: () => void;
};

const FORMATO_DATA = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
});

/** "9 de outubro de 2026"; vazio se a data não existe ou não é válida. */
export const dataDaBandeira = (iso: string | undefined): string => {
  if (!iso) return "";
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? "" : FORMATO_DATA.format(data);
};

/** Bandeirinhas que, ao toque, mostram o nome do estado/país e a data da primeira vez. */
export const BandeirasToque = ({ bandeiras, altura = 22, max, onMais }: Props) => {
  const [aberta, setAberta] = useState<string | null>(null);

  useEffect(() => {
    if (!aberta) return;
    const fechar = (e: Event) => {
      if (!(e.target as Element | null)?.closest?.("[data-bandeira-toque]")) setAberta(null);
    };
    document.addEventListener("pointerdown", fechar);
    return () => document.removeEventListener("pointerdown", fechar);
  }, [aberta]);

  const visiveis = max === undefined ? bandeiras : bandeiras.slice(0, max);
  const excedentes = bandeiras.length - visiveis.length;
  const ativa = visiveis.find((b) => b.codigo === aberta);
  const data = dataDaBandeira(ativa?.primeiraVezEm);

  return (
    <div className={styles.raiz}>
      <div className={styles.linha}>
        {visiveis.map((b) => (
          <button
            key={b.codigo}
            type="button"
            data-bandeira-toque
            className={styles.botao}
            aria-expanded={aberta === b.codigo}
            aria-label={b.nome}
            onClick={() => setAberta(aberta === b.codigo ? null : b.codigo)}
          >
            <MiniaturaBandeira codigo={b.codigo} nome={b.nome} altura={altura} />
          </button>
        ))}
        {excedentes > 0 && onMais ? (
          <button
            type="button"
            className={styles.mais}
            aria-label={`Ver todas as ${bandeiras.length} bandeiras`}
            onClick={onMais}
          >
            +{excedentes}
          </button>
        ) : null}
      </div>
      {ativa ? (
        <span role="status" data-bandeira-toque className={styles.balao}>
          <strong>{ativa.nome}</strong>
          {data ? <span>Primeira vez em {data}</span> : null}
        </span>
      ) : null}
    </div>
  );
};
