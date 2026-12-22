"use client";

import { useState } from "react";
import Link from "next/link";
import { ApiError } from "@/lib/api";
import type { ItemPedidoDono, TipoPedidoDono } from "@/types/pedido-dono";
import styles from "../organizadores.module.css";
import { pedidosDonoAdminService } from "../../pedidos-dono/pedidos-dono.service";

const ROTULO_TIPO: Record<TipoPedidoDono, string> = {
  local: "É o meu local",
  servico: "É o meu serviço",
  evento: "Este evento é seu?",
  endereco: "Mudar endereço",
};

const hrefDoItem = (item: ItemPedidoDono): string => {
  if (item.tipo === "evento") return `/eventos/${encodeURIComponent(item.itemId)}`;
  if (item.tipo === "servico") return `/servicos/${encodeURIComponent(item.itemId)}`;
  return `/locais/${encodeURIComponent(item.itemId)}`;
};

/** SPEC 091 AP6 — pedido de dono (negócio, evento) ou de mudança de endereço. */
export const CardPedidoDono = ({
  item,
  onDecidido,
}: {
  item: ItemPedidoDono;
  onDecidido: (salvo: ItemPedidoDono) => void;
}) => {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const decidir = async (aprovar: boolean) => {
    setOcupado(true);
    setErro(null);
    try {
      onDecidido(await pedidosDonoAdminService.decidir(item.id, aprovar));
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : "Não deu para salvar.");
    } finally {
      setOcupado(false);
    }
  };

  const ig = item.organizador?.instagram;
  return (
    <article className={styles.card}>
      <div className={styles.textos}>
        <span className={styles.detalhe}>{ROTULO_TIPO[item.tipo]}</span>
        <Link href={hrefDoItem(item)} className={styles.nome}>
          {item.itemNome}
        </Link>
        {item.usuario ? (
          <span className={styles.detalhe}>
            Pedido de{" "}
            <Link href={`/perfil/${item.usuario.uid}`}>
              {item.usuario.nome || item.usuario.apelido}
            </Link>
            {item.organizador ? ` · ${item.organizador.empresa}` : ""}
            {ig ? ` · @${ig}` : ""}
          </span>
        ) : null}
        {item.dados ? <span className={styles.detalhe}>Novo endereço: {item.dados.endereco}</span> : null}
        {item.prova?.urlOrigem ? (
          <a
            href={item.prova.urlOrigem}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.detalhe}
          >
            Ver o post que anunciou o evento
          </a>
        ) : null}
        {item.motivo ? <span className={styles.detalhe}>Motivo: {item.motivo}</span> : null}
      </div>
      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
      {item.status === "pendente" ? (
        <div className={styles.acoes}>
          <button
            type="button"
            className={styles.botaoPerigo}
            onClick={() => void decidir(false)}
            disabled={ocupado}
          >
            Recusar
          </button>
          <button
            type="button"
            className={styles.botaoPrimario}
            onClick={() => void decidir(true)}
            disabled={ocupado}
          >
            Aprovar
          </button>
        </div>
      ) : null}
    </article>
  );
};
