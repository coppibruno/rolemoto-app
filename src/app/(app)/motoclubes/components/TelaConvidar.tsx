"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ApiError } from "@/lib/api";
import { urlClube } from "@/lib/motoclube";
import type { ConvitePendenteLider, Convidavel } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Avatar, Cabecalho, useToast } from "./Comuns";
import styles from "../motoclubes.module.css";

/** SPEC 078 (§7.4) — o líder busca pilotos (quem ele segue primeiro) e convida. */
export const TelaConvidar = ({ slug }: { slug: string }) => {
  const [texto, setTexto] = useState("");
  const [busca, setBusca] = useState("");
  const [itens, setItens] = useState<Convidavel[]>([]);
  const [pendentes, setPendentes] = useState<ConvitePendenteLider[]>([]);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro" | "proibido">("carregando");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    const id = window.setTimeout(() => setBusca(texto.trim()), 300);
    return () => window.clearTimeout(id);
  }, [texto]);

  const carregarPendentes = useCallback(async () => {
    const r = await motoclubeService.convitesPendentes(slug);
    setPendentes(r.itens);
  }, [slug]);

  useEffect(() => {
    let ativo = true;
    setEstado("carregando");
    motoclubeService
      .convidaveis(slug, busca.length >= 2 ? busca : "")
      .then((r) => {
        if (!ativo) return;
        setItens(r.itens);
        setEstado("ok");
      })
      .catch((e) => {
        if (!ativo) return;
        setEstado(e instanceof ApiError && e.status === 403 ? "proibido" : "erro");
      });
    return () => {
      ativo = false;
    };
  }, [slug, busca]);

  useEffect(() => {
    void carregarPendentes().catch(() => undefined);
  }, [carregarPendentes]);

  const convidar = async (p: Convidavel) => {
    setOcupado(p.uid);
    try {
      await motoclubeService.convidar(slug, p.uid);
      setItens((a) => a.map((x) => (x.uid === p.uid ? { ...x, convidado: true } : x)));
      toast.mostrar(`Convite enviado para ${p.apelido}`);
      await carregarPendentes();
    } catch (e) {
      toast.mostrar(e instanceof ApiError ? e.message : "Não foi possível convidar.");
    } finally {
      setOcupado(null);
    }
  };

  const cancelar = async (c: ConvitePendenteLider) => {
    setOcupado(c.id);
    try {
      await motoclubeService.cancelarConvite(slug, c.id);
      setPendentes((a) => a.filter((x) => x.id !== c.id));
      setItens((a) => a.map((x) => (x.uid === c.convidado.uid ? { ...x, convidado: false } : x)));
      toast.mostrar("Convite cancelado");
    } catch (e) {
      toast.mostrar(e instanceof ApiError ? e.message : "Não foi possível cancelar.");
    } finally {
      setOcupado(null);
    }
  };

  if (estado === "proibido") {
    return (
      <div className={styles.tela}>
        <Cabecalho titulo="Convidar" fallback={urlClube(slug)} />
        <p className={styles.vazio}>Só o líder do clube convida membros.</p>
      </div>
    );
  }

  return (
    <div className={styles.tela}>
      <Cabecalho titulo="Convidar membros" fallback={urlClube(slug)} />
      <p className={styles.aviso}>
        A entrada no clube é só por convite. O piloto recebe um aviso e o convite vale por 30 dias.
      </p>
      <label className={styles.campoBusca}>
        <span className="material-symbols-outlined" aria-hidden>
          search
        </span>
        <input
          type="search"
          value={texto}
          placeholder="Nome ou apelido do piloto"
          aria-label="Buscar piloto"
          onChange={(e) => setTexto(e.target.value)}
        />
      </label>

      {pendentes.length > 0 ? (
        <section className={styles.secao} aria-label="Convites pendentes">
          <h2 className={styles.tituloSecao}>Convites pendentes ({pendentes.length})</h2>
          <ul className={styles.lista}>
            {pendentes.map((c) => (
              <li key={c.id} className={styles.linha}>
                <Link href={`/perfil/${c.convidado.uid}`} className={styles.linhaLink}>
                  <Avatar fotoUrl={c.convidado.fotoUrl} />
                  <span className={styles.pessoaTextos}>
                    <span className={styles.pessoaNome}>{c.convidado.nome || c.convidado.apelido}</span>
                    <span className={styles.pessoaMeta}>
                      Expira em {new Date(c.expiraEm).toLocaleDateString("pt-BR")}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  className={`${styles.botaoSecundario} ${styles.botaoPequeno}`}
                  disabled={ocupado === c.id}
                  onClick={() => void cancelar(c)}
                >
                  Cancelar
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={styles.secao} aria-label="Pilotos">
        <h2 className={styles.tituloSecao}>{busca.length >= 2 ? "Resultado" : "Quem você segue"}</h2>
        {estado === "carregando" && itens.length === 0 ? (
          <div className={styles.esqueleto} style={{ height: 160 }} />
        ) : estado === "erro" ? (
          <p className={styles.vazio}>Não deu para buscar agora.</p>
        ) : itens.length === 0 ? (
          <p className={styles.vazio}>
            {busca.length >= 2 ? "Nenhum piloto com esse nome." : "Busque pelo nome ou apelido."}
          </p>
        ) : (
          <ul className={styles.lista}>
            {itens.map((p) => (
              <li key={p.uid} className={styles.linha}>
                <Link href={`/perfil/${p.uid}`} className={styles.linhaLink}>
                  <Avatar fotoUrl={p.fotoUrl} />
                  <span className={styles.pessoaTextos}>
                    <span className={styles.pessoaNome}>{p.nome || p.apelido}</span>
                    <span className={styles.pessoaMeta}>
                      @{p.apelido}
                      {p.tipoConta === "mochilinha" ? " · Mochilinha" : p.moto ? ` · ${p.moto}` : ""}
                      {p.seguidoPorMim ? " · você segue" : ""}
                    </span>
                  </span>
                </Link>
                {p.membroDe ? (
                  <button type="button" className={`${styles.botaoSecundario} ${styles.botaoPequeno}`} disabled>
                    Membro de {p.membroDe.sigla}
                  </button>
                ) : p.convidado ? (
                  <button type="button" className={`${styles.botaoSecundario} ${styles.botaoPequeno}`} disabled>
                    Convidado
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`${styles.botaoPrimario} ${styles.botaoPequeno}`}
                    disabled={ocupado === p.uid}
                    onClick={() => void convidar(p)}
                  >
                    Convidar
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      {toast.elemento}
    </div>
  );
};
