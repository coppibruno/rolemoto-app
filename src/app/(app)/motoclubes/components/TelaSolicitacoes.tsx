"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ApiError } from "@/lib/api";
import { urlClube } from "@/lib/motoclube";
import type { SolicitacaoClubeItem } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Avatar, Cabecalho, useToast } from "./Comuns";
import styles from "../motoclubes.module.css";

/** SPEC 086 (§7.4) — a diretoria do Grupo aprova ou recusa os pedidos de entrada. */
export const TelaSolicitacoes = ({ slug }: { slug: string }) => {
  const toast = useToast();
  const [itens, setItens] = useState<SolicitacaoClubeItem[]>([]);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro" | "negado">("carregando");
  const [ocupado, setOcupado] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const r = await motoclubeService.solicitacoes(slug);
      setItens(r.itens);
      setEstado("ok");
    } catch (e) {
      setEstado(e instanceof ApiError && e.status === 403 ? "negado" : "erro");
    }
  }, [slug]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const responder = async (p: SolicitacaoClubeItem, acao: "aprovar" | "recusar") => {
    setOcupado(p.uid);
    try {
      await motoclubeService.responderSolicitacao(slug, p.uid, acao);
      setItens((a) => a.filter((x) => x.uid !== p.uid));
      toast.mostrar(acao === "aprovar" ? `${p.apelido} entrou no grupo` : "Solicitação recusada");
    } catch (e) {
      toast.mostrar(e instanceof ApiError ? e.message : "Não foi possível responder.");
      await carregar();
    } finally {
      setOcupado(null);
    }
  };

  return (
    <div className={styles.tela}>
      <Cabecalho titulo="Solicitações" fallback={urlClube(slug)} />
      {estado === "carregando" ? (
        <div className={styles.esqueleto} style={{ height: 120 }} />
      ) : estado === "negado" ? (
        <p className={styles.vazio}>Só o líder e os admins veem as solicitações.</p>
      ) : estado === "erro" ? (
        <p className={styles.vazio}>Não foi possível carregar as solicitações.</p>
      ) : itens.length === 0 ? (
        <p className={styles.vazio}>Nenhuma solicitação pendente.</p>
      ) : (
        <ul className={styles.lista}>
          {itens.map((p) => (
            <li key={p.uid} className={styles.linha} style={{ flexWrap: "wrap" }}>
              <Link href={`/perfil/${p.uid}`} className={styles.linhaLink}>
                <Avatar fotoUrl={p.fotoUrl} />
                <span className={styles.pessoaTextos}>
                  <span className={styles.pessoaNome}>{p.nome || p.apelido}</span>
                  <span className={styles.pessoaMeta}>
                    {p.tipoConta === "mochilinha" ? `@${p.apelido}` : p.moto || `@${p.apelido}`}
                  </span>
                  {p.mensagem ? (
                    <span className={styles.pessoaMeta} style={{ whiteSpace: "normal" }}>
                      “{p.mensagem}”
                    </span>
                  ) : null}
                  <span className={styles.pessoaMeta}>
                    {new Date(p.criadaEm).toLocaleDateString("pt-BR")}
                  </span>
                </span>
              </Link>
              <div className={styles.acoes} style={{ flexDirection: "row" }}>
                <button
                  type="button"
                  className={`${styles.botaoPrimario} ${styles.botaoPequeno}`}
                  disabled={ocupado === p.uid}
                  onClick={() => void responder(p, "aprovar")}
                >
                  Aprovar
                </button>
                <button
                  type="button"
                  className={`${styles.botaoSecundario} ${styles.botaoPequeno}`}
                  disabled={ocupado === p.uid}
                  onClick={() => void responder(p, "recusar")}
                >
                  Recusar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {toast.elemento}
    </div>
  );
};
