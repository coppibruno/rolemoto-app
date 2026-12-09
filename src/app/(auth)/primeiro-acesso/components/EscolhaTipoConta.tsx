"use client";

import type { TipoConta } from "@/types/user";
import { COPY } from "../constants";
import styles from "../primeiro-acesso.module.css";

type Props = {
  valor: TipoConta | null;
  onChange: (valor: TipoConta) => void;
  desabilitado?: boolean;
};

const OPCOES: { valor: TipoConta; icone: string; label: string; descricao: string }[] = [
  {
    valor: "piloto",
    icone: "two_wheeler",
    label: COPY.tipoPiloto,
    descricao: COPY.tipoPilotoDescricao,
  },
  {
    valor: "mochilinha",
    icone: "backpack",
    label: COPY.tipoMochilinha,
    descricao: COPY.tipoMochilinhaDescricao,
  },
  {
    valor: "organizador",
    icone: "storefront",
    label: COPY.tipoOrganizador,
    descricao: COPY.tipoOrganizadorDescricao,
  },
];

/** SPEC 070/079 — passo inicial: "Tenho moto", "Sou mochilinha" ou "Sou organizador". */
export const EscolhaTipoConta = ({ valor, onChange, desabilitado }: Props) => (
  <div className={styles.ritmoBloco}>
    <span className={styles.label} id="tipo-conta-label">
      {COPY.tipoTitulo}
    </span>
    <div className={styles.ritmoLista} role="radiogroup" aria-labelledby="tipo-conta-label">
      {OPCOES.map((opcao) => {
        const selecionado = valor === opcao.valor;
        return (
          <button
            key={opcao.valor}
            type="button"
            role="radio"
            aria-checked={selecionado}
            className={`${styles.cardRitmo} ${selecionado ? styles.cardRitmoAtivo : ""}`}
            onClick={() => onChange(opcao.valor)}
            disabled={desabilitado}
          >
            <span className={`material-symbols-outlined ${styles.iconeTipoConta}`} aria-hidden>
              {opcao.icone}
            </span>
            <span className={styles.ritmoTextos}>
              <span className={styles.ritmoLabel}>{opcao.label}</span>
              <span className={styles.ritmoDescricao}>{opcao.descricao}</span>
            </span>
            <span className={`${styles.radio} ${selecionado ? styles.radioAtivo : ""}`} aria-hidden>
              <span className={styles.radioPonto} />
            </span>
          </button>
        );
      })}
    </div>
  </div>
);
