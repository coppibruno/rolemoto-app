"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { SwitchPainelCompleto } from "@/components/painel/SwitchPainelCompleto";
import { liberacaoService, type LiberacoesAdmin } from "@/lib/liberacao.service";
import { Cabecalho } from "@/app/(app)/motoclubes/components/Comuns";
import estilosTela from "@/app/(app)/motoclubes/motoclubes.module.css";
import styles from "@/components/painel/painel.module.css";

/** SPEC 091 Q27 / SPEC 092 AM15 — quem tem o painel completo liberado. Só admin. */
export const TelaAdminLiberacoes = () => {
  const [dados, setDados] = useState<LiberacoesAdmin | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    liberacaoService
      .listar()
      .then(setDados)
      .catch((e) => setErro(e instanceof ApiError ? e.message : "Não foi possível carregar."));
  }, []);

  return (
    <div className={estilosTela.tela}>
      <Cabecalho titulo="Painel completo" fallback="/perfil" />
      <p className={styles.aviso}>
        Libera os números extras (visitas, origem do público e histórico) no Balcão de um negócio ou no painel de
        eventos de um organizador. Para liberar alguém novo, abra o negócio ou o card em Organizadores.
      </p>
      {erro ? <p role="alert">{erro}</p> : null}
      {dados ? (
        <>
          <h2 className={styles.secaoTitulo}>Pessoas</h2>
          {dados.pessoas.length === 0 ? <p className={styles.aviso}>Nenhuma pessoa liberada.</p> : null}
          {dados.pessoas.map((p) => (
            <div key={p.uid} className={styles.secao}>
              <Link href={`/perfil/${p.uid}`} className={styles.nomeLiberado}>
                {p.empresa || p.nome}
                <span className="material-symbols-outlined" aria-hidden>
                  chevron_right
                </span>
              </Link>
              <SwitchPainelCompleto
                rotulo="Painel completo"
                inicial={p.plano}
                onSalvar={async (d) => (await liberacaoService.definirPessoa(p.uid, d)).plano}
              />
            </div>
          ))}
          <h2 className={styles.secaoTitulo}>Negócios</h2>
          {dados.negocios.length === 0 ? <p className={styles.aviso}>Nenhum negócio liberado.</p> : null}
          {dados.negocios.map((n) => (
            <div key={n.id} className={styles.secao}>
              <Link href={n.tipo === "servico" ? `/servicos/${n.id}` : `/locais/${n.id}`} className={styles.nomeLiberado}>
                {n.nome}
                <span className="material-symbols-outlined" aria-hidden>
                  chevron_right
                </span>
              </Link>
              <SwitchPainelCompleto
                rotulo="Painel completo"
                inicial={n.plano}
                onSalvar={async (d) => (await liberacaoService.definirNegocio(n.id, d)).plano}
              />
            </div>
          ))}
        </>
      ) : null}
    </div>
  );
};
