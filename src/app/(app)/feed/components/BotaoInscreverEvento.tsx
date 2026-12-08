"use client";

import type { AcessoEvento, ParticipacaoEvento, SituacaoEvento } from "@/types/evento";
import { ROTULOS_INGRESSO, ROTULOS_PARTICIPACAO } from "../constants";
import { useInscricaoEvento } from "../hooks/useInscricaoEvento";
import styles from "../feed.module.css";

type Props = {
  id: string;
  acesso: AcessoEvento;
  linkIngresso: string | null;
  inscrito: boolean;
  participacao?: ParticipacaoEvento;
  situacao?: SituacaoEvento;
  motoclubeSigla?: string | null;
  onMudou?: () => void;
};

export const BotaoInscreverEvento = ({
  id,
  acesso,
  linkIngresso,
  inscrito: inscritoInicial,
  participacao,
  situacao: situacaoInicial,
  motoclubeSigla,
  onMudou,
}: Props) => {
  const { situacao, enviando, erro, toast, inscrever, cancelar, abrirLinkIngresso } =
    useInscricaoEvento({
      id,
      acesso,
      linkIngresso,
      inscrito: inscritoInicial,
      participacao,
      situacao: situacaoInicial,
      onMudou,
    });

  const comIngresso = acesso === "ingresso";

  const conteudo = (() => {
    switch (situacao) {
    case "bloqueado":
      return (
        <p className={styles.avisoExclusivo}>
          <span className="material-symbols-outlined" aria-hidden>
            lock
          </span>
          {ROTULOS_PARTICIPACAO.exclusivo(motoclubeSigla)}
        </p>
      );
    case "recusado":
      return (
        <p className={styles.avisoExclusivo}>
          <span className="material-symbols-outlined" aria-hidden>
            block
          </span>
          {ROTULOS_PARTICIPACAO.recusado}
        </p>
      );
    case "pendente":
      return (
        <div className={styles.acoesInscritoEvento}>
          <span className={styles.chipPendente} aria-live="polite">
            <span className="material-symbols-outlined" aria-hidden>
              hourglass_top
            </span>
            {ROTULOS_PARTICIPACAO.pendente}
          </span>
          <button
            type="button"
            className={styles.botaoSecundarioEvento}
            onClick={() => void cancelar()}
            disabled={enviando}
            aria-busy={enviando}
          >
            {enviando ? "Cancelando…" : ROTULOS_PARTICIPACAO.cancelarPedido}
          </button>
        </div>
      );
    case "pedir":
      return (
        <button
          type="button"
          className={styles.botaoInscreverEvento}
          onClick={() => void inscrever()}
          disabled={enviando}
          aria-busy={enviando}
        >
          <span className="material-symbols-outlined" aria-hidden>
            {enviando ? "autorenew" : "lock_open"}
          </span>
          {enviando ? ROTULOS_PARTICIPACAO.pedindo : ROTULOS_PARTICIPACAO.pedir}
        </button>
      );
    case "inscrito":
      return (
        <div className={styles.acoesInscritoEvento}>
          <span className={styles.chipInscrito} aria-live="polite">
            <span className="material-symbols-outlined" aria-hidden>
              check_circle
            </span>
            {comIngresso ? ROTULOS_INGRESSO.inscrito : "Inscrito"}
          </span>
          {comIngresso ? (
            <button
              type="button"
              className={styles.botaoSecundarioEvento}
              onClick={abrirLinkIngresso}
            >
              {ROTULOS_INGRESSO.comprar}
            </button>
          ) : null}
          <button
            type="button"
            className={styles.botaoSecundarioEvento}
            onClick={() => void cancelar()}
            disabled={enviando}
            aria-busy={enviando}
          >
            {enviando ? "Cancelando…" : "Cancelar"}
          </button>
        </div>
      );
    default:
      return comIngresso ? (
        <div className={styles.acoesIngressoEvento}>
          <button
            type="button"
            className={styles.botaoInscreverEvento}
            onClick={abrirLinkIngresso}
          >
            <span className="material-symbols-outlined" aria-hidden>
              confirmation_number
            </span>
            {ROTULOS_INGRESSO.comprar}
          </button>
          <button
            type="button"
            className={styles.botaoJaTenhoIngresso}
            onClick={() => void inscrever()}
            disabled={enviando}
            aria-busy={enviando}
          >
            <span className="material-symbols-outlined" aria-hidden>
              {enviando ? "autorenew" : "how_to_reg"}
            </span>
            {enviando ? ROTULOS_INGRESSO.confirmando : ROTULOS_INGRESSO.jaTenho}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={styles.botaoInscreverEvento}
          onClick={() => void inscrever()}
          disabled={enviando}
          aria-busy={enviando}
        >
          <span className="material-symbols-outlined" aria-hidden>
            {enviando ? "autorenew" : "event_available"}
          </span>
          {enviando ? "Inscrevendo…" : "Inscreva-se"}
        </button>
      );
    }
  })();

  return (
    <div className={styles.blocoInscricaoEvento}>
      {conteudo}

      {erro ? (
        <p className={styles.erroInscricaoEvento} role="alert">
          {erro}
        </p>
      ) : null}

      {toast ? (
        <span className={styles.toastInscricaoEvento} role="status">
          {toast}
        </span>
      ) : null}
    </div>
  );
};
