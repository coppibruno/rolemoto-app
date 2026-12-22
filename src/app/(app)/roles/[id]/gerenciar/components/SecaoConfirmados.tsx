"use client";

import { useState } from "react";
import type { SolicitacaoLider } from "@/types/aprovacao";
import { ItemParticipante } from "@/components/participantes/ItemParticipante";
import { useParticipantes } from "@/components/participantes/hooks/useParticipantes";
import { CardConfirmado } from "@/app/(app)/aprovacoes/components/CardConfirmado";
import { SECAO_CONFIRMADOS, VAZIO_CONFIRMADOS } from "../constants";
import styles from "../gerenciar-role.module.css";

type Props = {
  roleId: string;
  criadorId: string;
  /** Contagem do rolê (o mesmo número do resumo). */
  total: number;
  itens: SolicitacaoLider[];
};

export const SecaoConfirmados = ({ roleId, criadorId, total, itens }: Props) => {
  // A fila de aprovação só traz rolê que ainda não saiu; ao vivo ou encerrado, a lista vem dos participantes.
  const buscarParticipantes = itens.length === 0 && total > 0;
  const participantes = useParticipantes("role", roleId, buscarParticipantes);
  const confirmados = participantes.itens.filter((p) => p.uid !== criadorId);
  const [aberta, setAberta] = useState(true);

  return (
    <section className={styles.secao} aria-label={SECAO_CONFIRMADOS}>
      <div className={styles.secaoCabecalho}>
        <h3 className={styles.secaoTitulo}>
          {SECAO_CONFIRMADOS}
          {total > 0 ? ` (${total})` : ""}
        </h3>
        {itens.length > 0 ? (
          <button
            type="button"
            className={styles.secaoToggle}
            aria-expanded={aberta}
            onClick={() => setAberta((v) => !v)}
          >
            {aberta ? "Ocultar" : "Mostrar"}
            <span className="material-symbols-outlined" aria-hidden>
              {aberta ? "expand_less" : "expand_more"}
            </span>
          </button>
        ) : null}
      </div>
      {buscarParticipantes ? (
        participantes.carregando ? (
          <p className={styles.vazio}>Carregando…</p>
        ) : participantes.erro ? (
          <p className={styles.vazio} role="alert">{participantes.erro}</p>
        ) : (
          <div className={styles.lista}>
            {confirmados.map((p) => (
              <ItemParticipante key={p.uid} participante={p} />
            ))}
          </div>
        )
      ) : itens.length === 0 ? (
        <p className={styles.vazio}>{VAZIO_CONFIRMADOS}</p>
      ) : aberta ? (
        <div className={styles.lista}>
          {itens.map((item) => (
            <CardConfirmado key={item.id} item={item} ocultarFaixa />
          ))}
        </div>
      ) : null}
    </section>
  );
};
