"use client";

import { useAuth } from "@/hooks/useAuth";
import { ehMochilinha } from "@/lib/mochilinha";
import type { VinculoMochilinhaItem } from "@/types/vinculo-mochilinha";
import { COPY_MOCHILINHA } from "../constants";
import { useVinculosMochilinha } from "../hooks/useVinculosMochilinha";
import { CardVinculo } from "./CardVinculo";
import { EscolherPiloto } from "./EscolherPiloto";
import styles from "../mochilinha.module.css";

/**
 * SPEC 070/076 CR3 — gestão do vínculo, sem cabeçalho. Serve à tela
 * `/perfil/mochilinha` e à seção "Mochilinha" de Editar perfil. As ações valem
 * na hora, sem depender do "Salvar" do formulário.
 */
export const GestaoMochilinha = () => {
  const { firebaseUser, usuario } = useAuth();
  const uid = firebaseUser?.uid ?? "";
  const vinculos = useVinculosMochilinha();
  const souMochilinha = ehMochilinha(usuario?.tipoConta);

  const recebidos = vinculos.itens.filter(
    (item) => item.papel === "piloto" && item.status === "pendente",
  );
  const ativos = vinculos.itens.filter((item) => item.status === "ativo");
  const enviados = vinculos.itens.filter(
    (item) => item.papel === "mochilinha" && item.status === "pendente",
  );
  const temAtivoComoMochilinha = ativos.some((item) => item.papel === "mochilinha");

  const card = (item: VinculoMochilinhaItem) => (
    <CardVinculo
      key={item.id}
      item={item}
      uid={uid}
      ocupado={vinculos.ocupado !== null}
      onDecidir={(acao) => void vinculos.decidir(item.id, acao)}
      onEncerrar={() => void vinculos.encerrar(item.id)}
      onProporRelacao={(relacao) => vinculos.proporRelacao(item.id, relacao)}
      onDecidirRelacao={(acao) => void vinculos.decidirRelacao(item.id, acao)}
    />
  );

  return (
    <>
      {vinculos.erro ? (
        <p className={styles.alerta} role="alert">
          {vinculos.erro}
        </p>
      ) : null}
      {vinculos.aviso ? (
        <p className={styles.alerta} role="status">
          {vinculos.aviso}
        </p>
      ) : null}

      {vinculos.carregando ? <p className={styles.texto}>{COPY_MOCHILINHA.carregando}</p> : null}

      {!vinculos.carregando && recebidos.length > 0 ? (
        <section className={styles.secao}>
          <h2 className={styles.tituloSecao}>{COPY_MOCHILINHA.pedidosRecebidos}</h2>
          <ul className={styles.lista}>{recebidos.map(card)}</ul>
        </section>
      ) : null}

      {!vinculos.carregando ? (
        <section className={styles.secao}>
          <h2 className={styles.tituloSecao}>
            {souMochilinha ? COPY_MOCHILINHA.meuPiloto : COPY_MOCHILINHA.minhasMochilinhas}
          </h2>
          {ativos.length > 0 ? (
            <ul className={styles.lista}>{ativos.map(card)}</ul>
          ) : (
            <p className={styles.texto}>
              {souMochilinha
                ? COPY_MOCHILINHA.semVinculoMochilinha
                : COPY_MOCHILINHA.semVinculoPiloto}
            </p>
          )}
        </section>
      ) : null}

      {!vinculos.carregando && enviados.length > 0 ? (
        <section className={styles.secao}>
          <h2 className={styles.tituloSecao}>{COPY_MOCHILINHA.pedidosEnviados}</h2>
          <ul className={styles.lista}>{enviados.map(card)}</ul>
        </section>
      ) : null}

      {!vinculos.carregando && souMochilinha && !temAtivoComoMochilinha ? (
        <section className={styles.secao}>
          <h2 className={styles.tituloSecao}>{COPY_MOCHILINHA.pedirVinculo}</h2>
          <EscolherPiloto onEnviar={vinculos.pedir} ocupado={vinculos.ocupado !== null} />
        </section>
      ) : null}
    </>
  );
};
