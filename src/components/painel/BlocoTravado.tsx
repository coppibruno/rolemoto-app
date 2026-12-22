"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import styles from "./painel.module.css";

type Props = {
  titulo: string;
  descricao: string;
  /** Envia o pedido aos admins ("Quero liberar"). Sem ele (admin conferindo), o botão não aparece. */
  onQueroLiberar?: () => Promise<void>;
};

/**
 * Bloco "Apenas assinantes" (SPEC 091 Q27, SPEC 092 Q7): cadeado, exemplo
 * borrado e o botão que avisa os admins. A API não manda os números.
 */
export const BlocoTravado = ({ titulo, descricao, onQueroLiberar }: Props) => {
  const [estado, setEstado] = useState<"ocioso" | "enviando" | "enviado">("ocioso");
  const [erro, setErro] = useState<string | null>(null);

  const pedir = async () => {
    if (!onQueroLiberar) return;
    setEstado("enviando");
    setErro(null);
    try {
      await onQueroLiberar();
      setEstado("enviado");
    } catch (e) {
      setEstado("ocioso");
      setErro(e instanceof ApiError ? e.message : "Não foi possível enviar o pedido.");
    }
  };

  return (
    <section className={styles.travado} aria-label={`${titulo} (apenas assinantes)`}>
      <div className={styles.travadoTopo}>
        <span className="material-symbols-outlined" aria-hidden>
          lock
        </span>
        {titulo}
        <span className={styles.travadoSelo}>Apenas assinantes</span>
      </div>
      <div className={styles.exemploBorrado} aria-hidden>
        {[30, 55, 40, 80, 60, 95, 70].map((h, i) => (
          <span key={i} style={{ height: `${h}%` }} />
        ))}
      </div>
      <p className={styles.travadoTexto}>{descricao}</p>
      {!onQueroLiberar ? null : estado === "enviado" ? (
        <p className={styles.travadoTexto} role="status">
          Pedido enviado. A equipe libera pelo app.
        </p>
      ) : (
        <button
          type="button"
          className={styles.botaoLiberar}
          onClick={() => void pedir()}
          disabled={estado === "enviando"}
        >
          {estado === "enviando" ? "Enviando…" : "Quero liberar"}
        </button>
      )}
      {erro ? (
        <p className={styles.travadoTexto} role="alert">
          {erro}
        </p>
      ) : null}
    </section>
  );
};
