"use client";

import { useRouter } from "next/navigation";
import type { DiaMetricas, PeriodoMetricas } from "@/types/metricas-app";
import { GuardaAdmin } from "../../components/GuardaAdmin";
import { useMetricas } from "../hooks/useMetricas";
import { GraficoDiario } from "./GraficoDiario";
import styles from "../metricas.module.css";

const PERIODOS: PeriodoMetricas[] = [7, 30, 90];

type CampoSerie = Exclude<keyof DiaMetricas, "dia">;

const GRAFICOS: { campo: CampoSerie; titulo: string; observacao?: string }[] = [
  { campo: "novosUsuarios", titulo: "Novos usuários" },
  {
    campo: "ativos",
    titulo: "Usuários ativos por dia",
    observacao: "Conta quem abriu o app logado no dia. Contagem começou com esta versão.",
  },
  { campo: "roles", titulo: "Rolês criados" },
  { campo: "participacoes", titulo: "Participações em rolês" },
  { campo: "gravacoes", titulo: "Rolês gravados (GPS)" },
  { campo: "posts", titulo: "Fotos postadas" },
];

const numero = (n: number) => n.toLocaleString("pt-BR");
const soma = (serie: DiaMetricas[], campo: CampoSerie) =>
  serie.reduce((t, d) => t + d[campo], 0);

const Conteudo = () => {
  const router = useRouter();
  const { dias, setDias, dados, carregando, erro, recarregar } = useMetricas();
  const serie = dados?.serie ?? [];
  const r = dados?.resumo;

  const kpis = r
    ? [
        { rotulo: "Usuários", valor: r.usuarios },
        { rotulo: `Novos em ${dias}d`, valor: r.novosNoPeriodo },
        { rotulo: "Ativos hoje", valor: r.ativosHoje },
        { rotulo: "Ativos 7d", valor: r.ativos7d },
        { rotulo: "Ativos 30d", valor: r.ativos30d },
        { rotulo: "Rolês", valor: r.roles },
        { rotulo: "Eventos", valor: r.eventos },
        { rotulo: "Gravações", valor: r.gravacoes },
        { rotulo: "Fotos", valor: r.posts },
      ]
    : [];

  return (
    <div className={styles.tela}>
      <header className={styles.cabecalho}>
        <button
          type="button"
          className={styles.botaoVoltar}
          aria-label="Voltar"
          onClick={() => router.back()}
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className={styles.titulo}>Métricas do app</h1>
      </header>

      <div className={styles.conteudo}>
        <div className={styles.periodos} role="radiogroup" aria-label="Período">
          {PERIODOS.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={dias === p}
              className={dias === p ? styles.periodoAtivo : styles.periodo}
              onClick={() => setDias(p)}
            >
              {p} dias
            </button>
          ))}
        </div>

        {erro ? (
          <div className={styles.erro}>
            <p>{erro}</p>
            <button type="button" onClick={() => void recarregar()}>
              Tentar de novo
            </button>
          </div>
        ) : null}

        {carregando && !dados ? <p className={styles.intro}>Carregando…</p> : null}

        {r ? (
          <div className={carregando ? styles.atualizando : undefined}>
            <ul className={styles.kpis}>
              {kpis.map((k) => (
                <li key={k.rotulo} className={styles.kpi}>
                  <strong>{numero(k.valor)}</strong>
                  <span>{k.rotulo}</span>
                </li>
              ))}
            </ul>

            <div className={styles.graficos}>
              <GraficoDiario
                titulo="Total de usuários"
                forma="linha"
                destaque={r.usuarios}
                legendaDestaque="hoje"
                pontos={serie.map((d) => ({ dia: d.dia, valor: d.totalUsuarios }))}
              />
              {GRAFICOS.map((g) => (
                <GraficoDiario
                  key={g.campo}
                  titulo={g.titulo}
                  destaque={soma(serie, g.campo)}
                  legendaDestaque={`em ${dias} dias`}
                  pontos={serie.map((d) => ({ dia: d.dia, valor: d[g.campo] }))}
                  observacao={g.observacao}
                />
              ))}
            </div>

            <details className={styles.tabelaBloco}>
              <summary>Ver tabela por dia</summary>
              <div className={styles.tabelaRolagem}>
                <table className={styles.tabela}>
                  <thead>
                    <tr>
                      <th>Dia</th>
                      <th>Total</th>
                      <th>Novos</th>
                      <th>Ativos</th>
                      <th>Rolês</th>
                      <th>Partic.</th>
                      <th>Grav.</th>
                      <th>Fotos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...serie].reverse().map((d) => (
                      <tr key={d.dia}>
                        <td>{`${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}`}</td>
                        <td>{numero(d.totalUsuarios)}</td>
                        <td>{d.novosUsuarios}</td>
                        <td>{d.ativos}</td>
                        <td>{d.roles}</td>
                        <td>{d.participacoes}</td>
                        <td>{d.gravacoes}</td>
                        <td>{d.posts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export const TelaMetricas = () => (
  <GuardaAdmin>
    <Conteudo />
  </GuardaAdmin>
);
