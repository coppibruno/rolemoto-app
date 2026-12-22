"use client";

import { useState } from "react";
import Link from "next/link";
import { pedidoDonoService } from "@/app/(app)/admin/pedidos-dono/pedidos-dono.service";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { temPermissao } from "@/lib/organizador";
import type { LocalDetalhe, TipoLocal } from "@/types/local";
import styles from "../local-detalhe.module.css";

type Props = {
  local: LocalDetalhe;
  tipo: TipoLocal;
};

/**
 * SPEC 091 AP6 — "É o meu negócio" em local ou serviço sem dono. Quem não tem a
 * permissão é levado a pedi-la em "Publicar no app"; a equipe aprova o pedido de dono.
 */
export const BlocoEhMeuNegocio = ({ local, tipo }: Props) => {
  const { usuario } = useAuth();
  const [enviado, setEnviado] = useState(local.pedidoDonoPendente === true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!usuario || !local.semDono || local.souDono) return null;

  const permissao = tipo === "servico" ? "criarServico" : "criarLocal";
  const pedir = async () => {
    setEnviando(true);
    setErro(null);
    try {
      await pedidoDonoService.pedir(tipo, local.id);
      setEnviado(true);
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : "Não deu para enviar. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  };

  if (enviado) {
    return (
      <div className={styles.blocoDono}>
        <p className={styles.blocoDonoTexto}>
          Pedido enviado. A equipe confirma se este negócio é seu e avisa você.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.blocoDono}>
      <p className={styles.blocoDonoTexto}>Este negócio ainda não tem dono no app.</p>
      {temPermissao(usuario, permissao) ? (
        <button type="button" className={styles.botaoDono} disabled={enviando} onClick={() => void pedir()}>
          {enviando ? "Enviando…" : "É o meu negócio"}
        </button>
      ) : (
        <Link href={`/perfil/organizador?pedir=${permissao}`} className={styles.botaoDono}>
          É o meu negócio
        </Link>
      )}
      {erro ? (
        <p className={styles.blocoDonoTexto} role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
};
