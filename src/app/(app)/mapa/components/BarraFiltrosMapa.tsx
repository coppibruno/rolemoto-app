"use client";

import { useState } from "react";
import {
  COR_RELAMPAGO,
  COR_TEXTO_TIPO,
  COR_TIPO,
  ICONE_TIPO,
  JANELAS_MAPA_DIAS,
  RAIOS_MAPA_KM,
  ROTULO_TIPO,
  TIPOS_MAPA,
  type JanelaMapaDias,
  type RaioMapaKm,
  type TipoMapa,
} from "@/lib/mapa/tipos";
import { BuscaMunicipio } from "./BuscaMunicipio";
import styles from "../mapa.module.css";

type Props = {
  tipos: TipoMapa[];
  raioKm: RaioMapaKm;
  dias: JanelaMapaDias;
  onDias: (dias: JanelaMapaDias) => void;
  onAlternarTipo: (tipo: TipoMapa) => void;
  onRaio: (raio: RaioMapaKm) => void;
  onIrPara: (lat: number, lng: number) => void;
  /** E2: camada pessoal ligada esconde os tipos. */
  rodeiAtivo: boolean;
  onRodei: () => void;
  /** Rota Biker: o raio e o período não valem (todos os pontos do Brasil). */
  semRaio?: boolean;
  /** SPEC 083 — interruptor "⚡ Relâmpago" (ligado por padrão). */
  relampagoLigado: boolean;
  onRelampago: () => void;
};

/** Topo (HTML sobre o mapa): "Ir para…", raio e chips de tipo. */
export const BarraFiltrosMapa = ({
  tipos,
  raioKm,
  dias,
  onDias,
  onAlternarTipo,
  onRaio,
  onIrPara,
  rodeiAtivo,
  onRodei,
  semRaio = false,
  relampagoLigado,
  onRelampago,
}: Props) => {
  const [raioAberto, setRaioAberto] = useState(false);
  return (
    <div className={styles.topo} data-card-mapa>
      <div className={styles.topoLinha}>
        <BuscaMunicipio onEscolher={onIrPara} />
        {semRaio ? (
          <span className={styles.botaoRaio} role="status">
            <span className="material-symbols-outlined" aria-hidden>public</span>
            Todo o Brasil
          </span>
        ) : (
        <button
          type="button"
          className={styles.botaoRaio}
          onClick={() => setRaioAberto((v) => !v)}
          aria-expanded={raioAberto}
          aria-label={`Raio de ${raioKm} km e próximos ${dias} dias. Toque para alterar`}
        >
          <span className="material-symbols-outlined" aria-hidden>radar</span>
          {raioKm} km · {dias} d
        </button>
        )}
      </div>
      {raioAberto && !semRaio ? (
        <div className={styles.filtroPainel}>
          <p className={styles.filtroRotulo}>Raio da busca</p>
          <div className={styles.raios} role="radiogroup" aria-label="Raio da busca">
            {RAIOS_MAPA_KM.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={r === raioKm}
                className={r === raioKm ? styles.raioAtivo : styles.raio}
                onClick={() => onRaio(r)}
              >
                {r} km
              </button>
            ))}
          </div>
          <p className={styles.filtroRotulo}>Rolês e eventos nos próximos</p>
          <div className={styles.raios} role="radiogroup" aria-label="Período de rolês e eventos">
            {JANELAS_MAPA_DIAS.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={d === dias}
                className={d === dias ? styles.raioAtivo : styles.raio}
                onClick={() => onDias(d)}
              >
                {d} dias
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className={styles.chips} role="group" aria-label="Tipos no mapa">
        {rodeiAtivo ? null : (
          <button
            type="button"
            aria-pressed={relampagoLigado}
            className={styles.chip}
            style={{
              borderColor: COR_RELAMPAGO,
              background: relampagoLigado ? COR_RELAMPAGO : "var(--surface)",
              color: relampagoLigado ? "#1a0d00" : "var(--on-surface)",
            }}
            onClick={onRelampago}
          >
            <span className={`material-symbols-outlined ${styles.chipIcone}`} aria-hidden>bolt</span>
            Relâmpago
          </button>
        )}
        {rodeiAtivo ? null : TIPOS_MAPA.map((t) => {
          const ativo = tipos.includes(t);
          return (
            <button
              key={t}
              type="button"
              aria-pressed={ativo}
              className={styles.chip}
              style={{
                // Ligado: preenchido com a cor do tipo. Desligado: fundo sólido, com contorno e
                // ícone na cor do tipo. Tudo cinza parecia botão desabilitado.
                borderColor: COR_TIPO[t],
                background: ativo ? COR_TIPO[t] : "var(--surface)",
                color: ativo ? COR_TEXTO_TIPO[t] : "var(--on-surface)",
              }}
              onClick={() => onAlternarTipo(t)}
            >
              <span
                className={`material-symbols-outlined ${styles.chipIcone}`}
                style={ativo ? undefined : { color: COR_TIPO[t] }}
                aria-hidden
              >
                {ICONE_TIPO[t]}
              </span>
              {ROTULO_TIPO[t]}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={rodeiAtivo}
          className={styles.chip}
          style={{
            borderColor: "var(--primary-container)",
            background: rodeiAtivo ? "var(--primary-container)" : "var(--surface)",
            color: rodeiAtivo ? "#1a0d00" : "var(--on-surface)",
          }}
          onClick={onRodei}
        >
          Onde já rodei
        </button>
      </div>
    </div>
  );
};
