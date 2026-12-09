"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GuardaAdmin } from "@/app/(app)/components/GuardaAdmin";
import type { ItemOrganizadorAdmin, StatusOrganizador } from "@/types/organizador";
import { organizadoresAdminService } from "../organizadores.service";
import { CardOrganizadorAdmin } from "./CardOrganizadorAdmin";
import styles from "../organizadores.module.css";

const ABAS: { status: StatusOrganizador; rotulo: string }[] = [
  { status: "pendente", rotulo: "Pendentes" },
  { status: "aprovado", rotulo: "Aprovados" },
  { status: "recusado", rotulo: "Recusados" },
];

const VAZIO: Record<StatusOrganizador, string> = {
  pendente: "Nenhum pedido esperando aprovação.",
  aprovado: "Nenhum organizador aprovado ainda.",
  recusado: "Nenhum pedido recusado.",
};

/** SPEC 080 — aprovar organizadores e liberar o que cada um pode criar. */
const Conteudo = () => {
  const router = useRouter();
  const [aba, setAba] = useState<StatusOrganizador>("pendente");
  const [itens, setItens] = useState<ItemOrganizadorAdmin[] | null>(null);
  const [pendentes, setPendentes] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async (status: StatusOrganizador) => {
    setErro(null);
    setItens(null);
    try {
      const [lista, contagem] = await Promise.all([
        organizadoresAdminService.listar(status),
        organizadoresAdminService.contagem(),
      ]);
      setItens(lista.itens);
      setPendentes(contagem.pendentes);
    } catch {
      setErro("Não foi possível carregar a lista.");
      setItens([]);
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
    void organizadoresAdminService
      .contagem()
      .then((r) => setPendentes(r.pendentes))
      .catch(() => undefined);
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
      ) : itens.length === 0 ? (
        <p className={styles.vazio}>{VAZIO[aba]}</p>
      ) : (
        <ul className={styles.lista}>
          {itens.map((item) => (
            <li key={item.uid}>
              <CardOrganizadorAdmin item={item} onSalvo={aoSalvar} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const TelaAdminOrganizadores = () => (
  <GuardaAdmin>
    <Conteudo />
  </GuardaAdmin>
);
