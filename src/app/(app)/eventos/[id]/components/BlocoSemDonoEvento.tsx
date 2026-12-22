"use client";

import { useState } from "react";
import Link from "next/link";
import { pedidoDonoService } from "@/app/(app)/admin/pedidos-dono/pedidos-dono.service";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { temPermissao } from "@/lib/organizador";
import type { EventoDetalhe } from "@/types/evento";
import styles from "../evento-detalhe.module.css";

type Props = {
  evento: EventoDetalhe;
};

/**
 * SPEC 091 AP6 — evento vindo da fila de sugestões, sem dono: "Este evento é seu?".
 * Quem não tem `criarEvento` vai pedir a permissão; a equipe confere o post de origem.
 */
export const BlocoSemDonoEvento = ({ evento }: Props) => {
  const { usuario } = useAuth();
  const [enviado, setEnviado] = useState(evento.pedidoDonoPendente === true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!usuario || !evento.semDono || evento.possoGerenciar) return null;

  const pedir = async () => {
    setEnviando(true);
    setErro(null);
    try {
      await pedidoDonoService.pedir("evento", evento.id);
      setEnviado(true);
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : "Não deu para enviar. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  };

  if (enviado) {
    return (
      <p className={styles.linkAvaliacao} role="status">
        Pedido enviado. A equipe confere e avisa você.
      </p>
    );
  }

  return (
    <div>
      {temPermissao(usuario, "criarEvento") ? (
        <button
          type="button"
          className={styles.linkAvaliacao}
          disabled={enviando}
          onClick={() => void pedir()}
        >
          <span className="material-symbols-outlined" aria-hidden>
            verified_user
          </span>
          {enviando ? "Enviando…" : "Este evento é seu?"}
        </button>
      ) : (
        <Link href="/perfil/organizador?pedir=criarEvento" className={styles.linkAvaliacao}>
          <span className="material-symbols-outlined" aria-hidden>
            verified_user
          </span>
          Este evento é seu?
        </Link>
      )}
      {erro ? <p role="alert">{erro}</p> : null}
    </div>
  );
};
