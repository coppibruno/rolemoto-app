"use client";

import { useEffect, useState } from "react";
import { formatarCronometro } from "@/lib/telemetria/formatar-telemetria";
import { formatarPausadoHa, tempoAtivoAteAgoraMs } from "@/lib/telemetria/pausa";
import { AtalhoSosGravacao } from "@/components/sos/AtalhoSosGravacao";
import { BotaoControleGravacao } from "./BotaoControleGravacao";
import { StatusGravacao } from "./StatusGravacao";
import styles from "@/components/telemetria/telemetria.module.css";

type Props = {
  iniciadoEm: string;
  /** SPEC 088: epoch ms da pausa em aberto; `null` = gravando. */
  pausadoEm?: number | null;
  /** SPEC 088: soma das pausas já encerradas (ms). */
  tempoPausadoMs?: number;
  ocupado: boolean;
  onEncerrar: () => void;
  /** Ausente (web/app antigo): sem botão Pausar. */
  onPausar?: () => void;
  onRetomar?: () => void;
};

export const PainelGravacaoAtiva = ({
  iniciadoEm,
  pausadoEm = null,
  tempoPausadoMs = 0,
  ocupado,
  onEncerrar,
  onPausar,
  onRetomar,
}: Props) => {
  const [agora, setAgora] = useState(() => Date.now());

  useEffect(() => {
    setAgora(Date.now());
    const id = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [iniciadoEm, pausadoEm]);

  const pausado = pausadoEm !== null;
  // Q2/Q15: só o tempo ativo; congela na pausa.
  const segundos = Math.floor(
    tempoAtivoAteAgoraMs(Date.parse(iniciadoEm), { pausadoEm, tempoPausadoMs }, agora) / 1000,
  );

  return (
    <section className={`${styles.card} ${styles.cardCockpit}`}>
      <div className={styles.statusLinha}>
        {pausado ? (
          <StatusGravacao
            label="Gravação pausada"
            hint="GPS desligado — nada é gravado na pausa"
            icone="pause_circle"
          />
        ) : (
          <StatusGravacao
            label="Gravando em segundo plano"
            hint="Sinal GPS ativo e otimizado"
            gravando
          />
        )}
        <div className={`${styles.cronometro} ${pausado ? styles.cronometroPausado : ""}`}>
          <span className="material-symbols-outlined">{pausado ? "pause" : "timer"}</span>
          <span className={styles.cronometroNum}>{formatarCronometro(segundos)}</span>
        </div>
      </div>

      {pausado ? (
        <p className={styles.faixaPausa} role="status">
          <span className="material-symbols-outlined" aria-hidden>
            pause_circle
          </span>
          {formatarPausadoHa(pausadoEm, agora)}
        </p>
      ) : null}

      {/* SPEC 073 — faixa e atalho de SOS quando a gravação é de um rolê ao vivo. */}
      <AtalhoSosGravacao />

      {pausado ? (
        <>
          <BotaoControleGravacao
            label="Retomar gravação"
            icone="play_circle"
            disabled={ocupado || !onRetomar}
            onClick={() => onRetomar?.()}
          />
          <button
            type="button"
            className={styles.ctaSecundario}
            disabled={ocupado}
            onClick={onEncerrar}
          >
            <span className="material-symbols-outlined">stop_circle</span>
            Finalizar e ver rota
          </button>
        </>
      ) : (
        <>
          <BotaoControleGravacao
            label="Encerrar e ver rota"
            icone="stop_circle"
            disabled={ocupado}
            onClick={onEncerrar}
          />
          {onPausar ? (
            <button
              type="button"
              className={`${styles.ctaSecundario} ${styles.ctaNeutro}`}
              disabled={ocupado}
              onClick={onPausar}
            >
              <span className="material-symbols-outlined">pause_circle</span>
              Pausar (parada longa, pernoite)
            </button>
          ) : null}
        </>
      )}
    </section>
  );
};
