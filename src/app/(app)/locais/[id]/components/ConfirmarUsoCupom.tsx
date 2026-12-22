"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { diaQueLibera } from "@/lib/oferta-local";
import type { CupomOferta, SituacaoUsoCupom } from "@/types/oferta-local";
import { ofertaLocalService } from "../../services/oferta-local.service";
import styles from "../ofertas.module.css";

type Props = { localId: string; cupom: CupomOferta; onUsado?: () => void };

/** O botão de confirmar nasce travado por um instante: toque duplo não gasta o cupom. */
const TRAVA_MS = 700;

const novaChave = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

const depoisDeste = (uso: SituacaoUsoCupom, limite: CupomOferta["limiteUso"]): string => {
  if (uso.restantes === null || !limite) return "Este cupom não tem limite de uso.";
  // `restantes` ainda conta este uso.
  if (uso.restantes > 1) return `Depois deste, você ainda pode usar mais ${uso.restantes - 1}.`;
  return uso.liberaEm
    ? `Depois deste, o cupom só volta em ${diaQueLibera(uso.liberaEm)}.`
    : "Este é o único uso: o cupom não volta.";
};

/** "Já usei": quem toca é o atendente, depois de dar o desconto. Sempre em dois passos. */
export const ConfirmarUsoCupom = ({ localId, cupom, onUsado }: Props) => {
  const [passo, setPasso] = useState<"pronto" | "confirmar" | "enviando" | "usado">("pronto");
  const [travado, setTravado] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [depois, setDepois] = useState<SituacaoUsoCupom | null>(null);
  // A mesma chave em todas as tentativas: se a resposta se perder, não conta em dobro.
  const chave = useRef(novaChave());

  useEffect(() => {
    if (passo !== "confirmar") return;
    setTravado(true);
    const t = setTimeout(() => setTravado(false), TRAVA_MS);
    return () => clearTimeout(t);
  }, [passo]);

  const confirmar = async () => {
    setPasso("enviando");
    setErro(null);
    try {
      const r = await ofertaLocalService.confirmarUso(localId, cupom.ofertaId, chave.current);
      setDepois(r.uso);
      setPasso("usado");
      onUsado?.();
    } catch (e) {
      setErro(e instanceof ApiError && e.status === 409 ? e.message : "Não foi possível registrar. Tente de novo.");
      setPasso("confirmar");
    }
  };

  if (passo === "usado") {
    return (
      <div className={styles.usoFeito} role="status">
        <span className="material-symbols-outlined" aria-hidden>
          check_circle
        </span>
        <strong>Cupom usado</strong>
        {depois?.esgotado ? (
          <span>{depois.liberaEm ? `Volta em ${diaQueLibera(depois.liberaEm)}` : "Era de uso único"}</span>
        ) : depois?.restantes ? (
          <span>
            {depois.restantes === 1 ? "Resta 1 uso" : `Restam ${depois.restantes} usos`}
          </span>
        ) : null}
      </div>
    );
  }

  if (passo === "pronto") {
    return (
      <div className={styles.usoBloco}>
        <button type="button" className={styles.cta} onClick={() => setPasso("confirmar")}>
          Já usei
        </button>
        <p className={styles.usoDica}>O atendente toca aqui depois de dar o desconto.</p>
      </div>
    );
  }

  const enviando = passo === "enviando";
  return (
    <div className={styles.usoConfirmar} role="group" aria-labelledby="uso-pergunta">
      <strong id="uso-pergunta">O desconto já foi dado no caixa?</strong>
      <p>Confirmar gasta o cupom e não dá para desfazer. {depoisDeste(cupom.uso, cupom.limiteUso)}</p>
      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
      <button type="button" className={styles.botaoAindaNao} onClick={() => setPasso("pronto")} disabled={enviando}>
        Ainda não
      </button>
      <button type="button" className={styles.cta} onClick={() => void confirmar()} disabled={enviando || travado}>
        {enviando ? "Registrando…" : "Sim, desconto dado"}
      </button>
    </div>
  );
};
