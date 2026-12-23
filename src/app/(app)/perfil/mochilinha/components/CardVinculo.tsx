"use client";

import Link from "next/link";
import { useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { ROTULO_RELACAO } from "@/lib/mochilinha";
import type {
  RelacaoMochilinha,
  VinculoMochilinhaItem,
} from "@/types/vinculo-mochilinha";
import { COPY_MOCHILINHA, confirmaDesvincular } from "../constants";
import { SeletorRelacao } from "./SeletorRelacao";
import styles from "../mochilinha.module.css";

type Props = {
  item: VinculoMochilinhaItem;
  uid: string;
  ocupado: boolean;
  onDecidir: (acao: "aceitar" | "recusar") => void;
  onEncerrar: () => void;
  onProporRelacao: (relacao: RelacaoMochilinha) => Promise<boolean>;
  onDecidirRelacao: (acao: "aceitar" | "recusar") => void;
};

export const CardVinculo = ({
  item,
  uid,
  ocupado,
  onDecidir,
  onEncerrar,
  onProporRelacao,
  onDecidirRelacao,
}: Props) => {
  const [mudando, setMudando] = useState(false);
  const [nova, setNova] = useState<RelacaoMochilinha | null>(null);
  const relacao = ROTULO_RELACAO[item.relacao];
  const pendente = item.status === "pendente";
  const proposta = item.relacaoPendente;

  const encerrar = () => {
    if (!window.confirm(confirmaDesvincular(item.parceiro.apelido))) return;
    onEncerrar();
  };

  const propor = async () => {
    if (!nova) return;
    if (await onProporRelacao(nova)) {
      setMudando(false);
      setNova(null);
    }
  };

  return (
    <li className={styles.card}>
      <Link href={`/perfil/${item.parceiro.uid}`} className={styles.pessoa}>
        {item.parceiro.fotoUrl ? (
          <Foto
            src={item.parceiro.fotoUrl}
            tamanho="mini"
            alt=""
            className={styles.avatar}
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className={styles.avatarVazio} aria-hidden>
            <span className="material-symbols-outlined">account_circle</span>
          </span>
        )}
        <span className={styles.textos}>
          <span className={styles.nome}>{item.parceiro.nome || item.parceiro.apelido}</span>
          <span className={styles.detalhe}>
            @{item.parceiro.apelido} · {relacao}
          </span>
        </span>
      </Link>

      {proposta ? (
        <p className={styles.alerta}>
          {proposta.propostaPor === uid
            ? COPY_MOCHILINHA.aguardandoRelacao(ROTULO_RELACAO[proposta.relacao])
            : COPY_MOCHILINHA.propostaRecebida(ROTULO_RELACAO[proposta.relacao])}
        </p>
      ) : null}

      {proposta && proposta.propostaPor !== uid ? (
        <div className={styles.acoes}>
          <button
            type="button"
            className={styles.botaoPrimario}
            onClick={() => onDecidirRelacao("aceitar")}
            disabled={ocupado}
          >
            {COPY_MOCHILINHA.aceitar}
          </button>
          <button
            type="button"
            className={styles.botao}
            onClick={() => onDecidirRelacao("recusar")}
            disabled={ocupado}
          >
            {COPY_MOCHILINHA.recusar}
          </button>
        </div>
      ) : null}

      {mudando ? (
        <>
          <SeletorRelacao
            valor={nova}
            onChange={setNova}
            ocultar={item.relacao}
            desabilitado={ocupado}
          />
          <div className={styles.acoes}>
            <button
              type="button"
              className={styles.botaoPrimario}
              onClick={() => void propor()}
              disabled={ocupado || !nova}
            >
              {COPY_MOCHILINHA.propor}
            </button>
            <button
              type="button"
              className={styles.botao}
              onClick={() => setMudando(false)}
              disabled={ocupado}
            >
              {COPY_MOCHILINHA.cancelar}
            </button>
          </div>
        </>
      ) : null}

      {pendente && item.papel === "piloto" ? (
        <div className={styles.acoes}>
          <button
            type="button"
            className={styles.botaoPrimario}
            onClick={() => onDecidir("aceitar")}
            disabled={ocupado}
          >
            {COPY_MOCHILINHA.aceitar}
          </button>
          <button
            type="button"
            className={styles.botao}
            onClick={() => onDecidir("recusar")}
            disabled={ocupado}
          >
            {COPY_MOCHILINHA.recusar}
          </button>
        </div>
      ) : null}

      {pendente && item.papel === "mochilinha" ? (
        <div className={styles.acoes}>
          <button type="button" className={styles.botao} onClick={encerrar} disabled={ocupado}>
            {COPY_MOCHILINHA.cancelarPedido}
          </button>
        </div>
      ) : null}

      {!pendente && !mudando ? (
        <div className={styles.acoes}>
          <button
            type="button"
            className={styles.botao}
            onClick={() => setMudando(true)}
            disabled={ocupado}
          >
            {COPY_MOCHILINHA.mudarRelacao}
          </button>
          <button type="button" className={styles.botaoPerigo} onClick={encerrar} disabled={ocupado}>
            {COPY_MOCHILINHA.desvincular}
          </button>
        </div>
      ) : null}
    </li>
  );
};
