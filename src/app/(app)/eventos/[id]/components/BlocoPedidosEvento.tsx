"use client";

import { useCallback, useEffect, useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { ApiError } from "@/lib/api";
import { eventoDetalheService, type PedidoEventoItem } from "../services/evento-detalhe.service";
import styles from "../evento-detalhe.module.css";

type Props = {
  eventoId: string;
  onMudou: () => void;
};

/**
 * Pedidos para participar (evento fechado: quem criou; "membros + pedidos":
 * o líder do clube). Aceitar inscreve a pessoa; recusar não deixa pedir de novo.
 */
export const BlocoPedidosEvento = ({ eventoId, onMudou }: Props) => {
  const [itens, setItens] = useState<PedidoEventoItem[] | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      setItens((await eventoDetalheService.pedidos(eventoId)).itens);
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não deu para carregar os pedidos");
      setItens([]);
    }
  }, [eventoId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const decidir = async (uid: string, decisao: "aceitar" | "recusar") => {
    setOcupado(uid);
    setErro(null);
    try {
      await eventoDetalheService.decidirPedido(eventoId, uid, decisao);
      setItens((atuais) => (atuais ?? []).filter((p) => p.uid !== uid));
      onMudou();
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não deu para responder o pedido");
    } finally {
      setOcupado(null);
    }
  };

  return (
    <section className={styles.card} id="pedidos" aria-labelledby="titulo-pedidos">
      <div className={styles.cardCabecalho}>
        <h3 className={styles.cardTitulo} id="titulo-pedidos">
          Pedidos para participar
        </h3>
        <span className={styles.contagem}>{itens?.length ?? "…"}</span>
      </div>
      {itens && itens.length === 0 ? (
        <p className={styles.texto}>Nenhum pedido esperando resposta.</p>
      ) : null}
      <ul className={styles.listaPedidos}>
        {(itens ?? []).map((p) => (
          <li key={p.uid} className={styles.pedido}>
            {p.fotoUrl ? (
              <Foto src={p.fotoUrl} tamanho="mini" alt="" className={styles.pedidoFoto} />
            ) : (
              <span className={`material-symbols-outlined ${styles.pedidoFoto}`} aria-hidden>
                person
              </span>
            )}
            <span className={styles.pedidoNome}>
              <strong>{p.nome}</strong>
              <small>
                @{p.apelido}
                {p.moto ? ` · ${p.moto}` : ""}
                {p.motoclube ? ` · ${p.motoclube.sigla}` : ""}
              </small>
            </span>
            <span className={styles.pedidoAcoes}>
              <button
                type="button"
                className={styles.pedidoRecusar}
                onClick={() => void decidir(p.uid, "recusar")}
                disabled={ocupado !== null}
                aria-label={`Recusar ${p.nome}`}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  close
                </span>
              </button>
              <button
                type="button"
                className={styles.pedidoAceitar}
                onClick={() => void decidir(p.uid, "aceitar")}
                disabled={ocupado !== null}
              >
                {ocupado === p.uid ? "…" : "Aceitar"}
              </button>
            </span>
          </li>
        ))}
      </ul>
      {erro ? (
        <p className={styles.textoErro} role="alert">
          {erro}
        </p>
      ) : null}
    </section>
  );
};
