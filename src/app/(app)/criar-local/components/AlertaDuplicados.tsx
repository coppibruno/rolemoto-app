"use client";

import Link from "next/link";
import type { LocalParecido } from "../../locais/services/locais.service";
import styles from "../criar-local.module.css";

type Props = {
  itens: LocalParecido[];
  pedidoEnviadoId: string | null;
  onEhMeu: (item: LocalParecido) => void;
  onCriarNovo: () => void;
};

/** SPEC 091 AP6 — "Já existe X a N m. É o seu?" antes de criar um ponto duplicado. */
export const AlertaDuplicados = ({ itens, pedidoEnviadoId, onEhMeu, onCriarNovo }: Props) => {
  if (itens.length === 0 && !pedidoEnviadoId) return null;
  return (
    <div className={styles.cartao} role="alert">
      <span className={styles.label}>Já existe um ponto parecido aqui</span>
      {itens.map((item) => (
        <div key={item.id}>
          <p>
            Já existe <strong>{item.nome}</strong> a {item.distanciaM} m. É o seu?
          </p>
          <Link href={`/${item.tipo === "servico" ? "servicos" : "locais"}/${item.id}`} target="_blank">
            Ver {item.nome}
          </Link>
          {item.semDono ? (
            <button
              type="button"
              className={styles.botaoGps}
              onClick={() => onEhMeu(item)}
              disabled={pedidoEnviadoId === item.id}
            >
              {pedidoEnviadoId === item.id ? "Pedido enviado" : "É o meu"}
            </button>
          ) : null}
        </div>
      ))}
      {pedidoEnviadoId ? (
        <p>Pedido enviado. A equipe confirma e avisa você.</p>
      ) : (
        <button type="button" className={styles.botaoGps} onClick={onCriarNovo}>
          Não é, criar novo
        </button>
      )}
    </div>
  );
};
