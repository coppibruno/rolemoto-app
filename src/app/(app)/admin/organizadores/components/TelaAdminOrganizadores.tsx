"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { GuardaAdmin } from "@/app/(app)/components/GuardaAdmin";
import type { ItemOrganizadorAdmin, StatusOrganizador } from "@/types/organizador";
import type { ItemPedidoDono } from "@/types/pedido-dono";
import { pedidosDonoAdminService } from "../../pedidos-dono/pedidos-dono.service";
import { organizadoresAdminService } from "../organizadores.service";
import { CardOrganizadorAdmin } from "./CardOrganizadorAdmin";
import { CardPedidoDono } from "./CardPedidoDono";
import styles from "../organizadores.module.css";

const ABAS: { status: StatusOrganizador; rotulo: string }[] = [
  { status: "pendente", rotulo: "Pendentes" },
  { status: "aprovado", rotulo: "Aprovados" },
  { status: "recusado", rotulo: "Recusados" },
];

const VAZIO: Record<StatusOrganizador, string> = {
  pendente: "Nenhum pedido esperando aprovação.",
  aprovado: "Nada aprovado ainda.",
  recusado: "Nenhum pedido recusado.",
};

const contarPendentes = async (): Promise<number> => {
  const [org, dono] = await Promise.all([
    organizadoresAdminService.contagem(),
    pedidosDonoAdminService.contagem(),
  ]);
  return org.pendentes + dono.pendentes;
};

/**
 * SPEC 080 + 091 AP6 — quem pode publicar e quem é dono de local, serviço ou evento,
 * na mesma tela e com as mesmas abas.
 */
const Conteudo = () => {
  const router = useRouter();
  const [aba, setAba] = useState<StatusOrganizador>("pendente");
  const [itens, setItens] = useState<ItemOrganizadorAdmin[] | null>(null);
  const [donos, setDonos] = useState<ItemPedidoDono[]>([]);
  const [pendentes, setPendentes] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Trocar de aba com internet lenta: a resposta da aba anterior não pode cair nesta.
  const pedidoRef = useRef(0);

  const carregar = useCallback(async (status: StatusOrganizador) => {
    const pedido = ++pedidoRef.current;
    setErro(null);
    setItens(null);
    try {
      const [lista, listaDonos, total] = await Promise.all([
        organizadoresAdminService.listar(status),
        pedidosDonoAdminService.listar(status),
        contarPendentes(),
      ]);
      if (pedido !== pedidoRef.current) return;
      setItens(lista.itens);
      setDonos(listaDonos.itens);
      setPendentes(total);
    } catch {
      if (pedido !== pedidoRef.current) return;
      setErro("Não foi possível carregar a lista.");
      setItens([]);
      setDonos([]);
    }
  }, []);

  useEffect(() => {
    void carregar(aba);
  }, [aba, carregar]);

  /** Mudou de aba (aprovou/recusou): some desta lista. */
  const aoSalvar = (salvo: ItemOrganizadorAdmin) => {
    setItens((atual) =>
      (atual ?? [])
        .map((i) => (i.uid === salvo.uid ? salvo : i))
        .filter((i) => i.organizador.status === aba),
    );
    void contarPendentes().then(setPendentes).catch(() => undefined);
  };

  return (
    <div className={styles.tela}>
      <header className={styles.cabecalho}>
        <button
          type="button"
          className={styles.voltar}
          aria-label="Voltar"
          onClick={() => router.push("/perfil")}
        >
          <span className="material-symbols-outlined" aria-hidden>
            arrow_back
          </span>
        </button>
        <h1 className={styles.tituloPagina}>Organizadores</h1>
      </header>

      <div className={styles.abas} role="tablist" aria-label="Situação do pedido">
        {ABAS.map((a) => (
          <button
            key={a.status}
            type="button"
            role="tab"
            aria-selected={aba === a.status}
            className={`${styles.aba} ${aba === a.status ? styles.abaAtiva : ""}`}
            onClick={() => setAba(a.status)}
          >
            {a.rotulo}
            {a.status === "pendente" && pendentes ? (
              <span className={styles.contador}>{pendentes}</span>
            ) : null}
          </button>
        ))}
      </div>

      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}

      {itens === null ? (
        <p className={styles.vazio}>Carregando…</p>
      ) : itens.length + donos.length === 0 ? (
        erro ? null : <p className={styles.vazio}>{VAZIO[aba]}</p>
      ) : (
        <>
          {itens.length > 0 ? (
            <section className={styles.grupo} aria-labelledby="grupo-publicar">
              <h2 id="grupo-publicar" className={styles.tituloGrupo}>
                Publicar no app ({itens.length})
              </h2>
              <ul className={styles.lista}>
                {itens.map((item) => (
                  <li key={item.uid}>
                    <CardOrganizadorAdmin item={item} onSalvo={aoSalvar} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {donos.length > 0 ? (
            <section className={styles.grupo} aria-labelledby="grupo-dono">
              <h2 id="grupo-dono" className={styles.tituloGrupo}>
                Dono de local, serviço ou evento ({donos.length})
              </h2>
              <ul className={styles.lista}>
                {donos.map((item) => (
                  <li key={item.id}>
                    {/* Recarrega: aprovar um pedido recusa os outros do mesmo item. */}
                    <CardPedidoDono item={item} onDecidido={() => void carregar(aba)} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
};

export const TelaAdminOrganizadores = () => (
  <GuardaAdmin>
    <Conteudo />
  </GuardaAdmin>
);
