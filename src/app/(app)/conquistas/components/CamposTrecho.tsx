"use client";

import type { useFormularioConquista } from "../hooks/useFormularioConquista";
import { DURACAO_MAX_MIN, DURACAO_MIN_MIN } from "../constants";
import styles from "../conquistas.module.css";

type Form = ReturnType<typeof useFormularioConquista>;

const formatarKm = (km: number) =>
  `${km.toLocaleString("pt-BR", { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;

/** Pino ou trecho. Só na criação: o tipo não muda depois (SPEC 077). */
export const SeletorTipo = ({ form }: { form: Form }) => {
  if (form.editando) {
    return (
      <p className={styles.tipoFixo}>
        <span className="material-symbols-outlined" aria-hidden>
          {form.trecho ? "flag" : "military_tech"}
        </span>
        {form.trecho ? "Trecho A → B · ranking por tempo" : "Pino · ranking por velocidade"}
      </p>
    );
  }
  return (
    <div className={styles.segmento} role="radiogroup" aria-label="Tipo de conquista">
      {(
        [
          ["pino", "military_tech", "Pino", "Mais rápido no ponto"],
          ["trecho", "flag", "Trecho A → B", "Menor tempo de A até B"],
        ] as const
      ).map(([valor, icone, titulo, sub]) => (
        <button
          key={valor}
          type="button"
          role="radio"
          aria-checked={form.tipo === valor}
          className={`${styles.segmentoOpcao} ${form.tipo === valor ? styles.segmentoAtivo : ""}`}
          onClick={() => form.setTipo(valor)}
          disabled={form.salvando}
        >
          <span className="material-symbols-outlined" aria-hidden>
            {icone}
          </span>
          <span className={styles.segmentoTitulo}>{titulo}</span>
          <span className={styles.segmentoSub}>{sub}</span>
        </button>
      ))}
    </div>
  );
};

/** Qual ponto o toque no mapa move. */
export const SeletorPonto = ({ form }: { form: Form }) => (
  <div className={styles.pontos} role="radiogroup" aria-label="Ponto que o mapa move">
    {(["A", "B"] as const).map((ponto) => {
      const definido = ponto === "A" ? form.aDefinido : form.bDefinido;
      return (
        <button
          key={ponto}
          type="button"
          role="radio"
          aria-checked={form.pontoAtivo === ponto}
          className={`${styles.ponto} ${form.pontoAtivo === ponto ? styles.pontoAtivo : ""}`}
          onClick={() => form.escolherPonto(ponto)}
          disabled={form.salvando}
        >
          <span className={styles.pontoLetra}>{ponto}</span>
          {ponto === "A" ? "Início" : "Fim"}
          <span className="material-symbols-outlined" aria-hidden>
            {definido ? "check_circle" : "radio_button_unchecked"}
          </span>
        </button>
      );
    })}
  </div>
);

/** Distância e duração máxima. */
export const CamposTrecho = ({ form }: { form: Form }) => (
  <div className={styles.cartao}>
    {form.distanciaKm != null ? (
      <p className={styles.distancia}>
        <span className="material-symbols-outlined" aria-hidden>
          straighten
        </span>
        A até B em linha reta: <strong>{formatarKm(form.distanciaKm)}</strong>
      </p>
    ) : null}
    <label htmlFor="duracao-trecho" className={styles.label}>
      Tempo máximo para valer (minutos)
    </label>
    <input
      id="duracao-trecho"
      type="number"
      inputMode="numeric"
      className={styles.input}
      min={DURACAO_MIN_MIN}
      max={DURACAO_MAX_MIN}
      value={Number.isFinite(form.duracaoMin) ? form.duracaoMin : ""}
      onChange={(e) => form.setDuracaoMin(Math.round(Number(e.target.value)))}
      disabled={form.salvando}
    />
    <p className={form.duracaoValida ? styles.ajuda : styles.erroCampo}>
      {form.duracaoValida
        ? "Quem levar mais que isso de A até B não entra no ranking."
        : "Use de 1 a 360 minutos."}
    </p>
  </div>
);
