"use client";

import Link from "next/link";
import { useCuponsUsados } from "../hooks/useCuponsUsados";
import { COPY_CUPONS, formatarDataCupom, hrefNegocio } from "../cupons";
import styles from "../meus-roles.module.css";

/** Agenda › Cupons › Usados. */
export const ListaCuponsUsados = () => {
  const { itens, carregando, erro, recarregar } = useCuponsUsados(true);
  if (erro) {
    return (
      <button type="button" className={styles.botaoVazio} onClick={recarregar}>
        {COPY_CUPONS.tentar}
      </button>
    );
  }
  if (itens.length === 0) {
    return carregando ? (
      <p className={styles.cupomApoio} role="status">
        Carregando…
      </p>
    ) : (
      <div className={styles.vazio} role="status">
        <h2 className={styles.vazioTitulo}>{COPY_CUPONS.vazioUsados}</h2>
        <p className={styles.vazioTexto}>{COPY_CUPONS.vazioUsadosCorpo}</p>
      </div>
    );
  }
  return (
    <ul className={styles.listaCupons}>
      {itens.map((item) => (
        <li key={item.id}>
          <Link href={hrefNegocio(item)} className={styles.linhaCupom}>
            <span className={styles.linhaCupomTextos}>
              <span className={styles.linhaCupomNome}>{item.localNome}</span>
              <span className={styles.linhaCupomOferta}>{item.titulo}</span>
            </span>
            <span className={styles.linhaCupomLado}>
              <strong className={styles.linhaCupomRotulo}>{item.rotulo}</strong>
              <span className={styles.linhaCupomMeta}>{formatarDataCupom(item.usadoEm)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
};
