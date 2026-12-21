"use client";

import Link from "next/link";
import { MiniaturaBandeira } from "@/components/bandeiras/MiniaturaBandeira";
import { percentualEstado, ufsDoPlacar, type Malha } from "@/lib/desbravado/desbravado";
import { usePessoaDesbravada } from "../hooks/usePessoaDesbravada";
import { CabecalhoRanking } from "./CabecalhoRanking";
import { MapaAreasRodadas } from "./MapaAreasRodadas";
import styles from "../ranking.module.css";

/** Cidades desbravadas por estado (o estado com mais cidades primeiro), nomes em ordem alfabética. */
export const cidadesPorEstado = (
  malha: Malha,
  codigos: string[],
): { uf: string; nomes: string[] }[] => {
  const desbravadas = new Set(codigos);
  const porUf = new Map<string, string[]>();
  for (const m of malha.m) {
    if (!desbravadas.has(m[0])) continue;
    porUf.set(m[1], [...(porUf.get(m[1]) ?? []), m[7] || m[0]]);
  }
  return [...porUf.entries()]
    .map(([uf, nomes]) => ({ uf, nomes: nomes.sort((a, b) => a.localeCompare(b, "pt-BR")) }))
    .sort((a, b) => b.nomes.length - a.nomes.length || a.uf.localeCompare(b.uf));
};

const pluralizar = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

/** "Onde ela já rodou": áreas desbravadas de qualquer piloto (cidades, estados e países). */
export const TelaPessoaRodou = ({ uid }: { uid: string }) => {
  const { dados, malha, carregando, erro, naoEncontrado } = usePessoaDesbravada(uid);

  return (
    <div className={styles.tela}>
      <CabecalhoRanking titulo={dados?.pessoa.apelido ?? "Onde rodou"} hrefVoltar="/ranking" />
      {carregando ? <p className={styles.aviso}>Carregando…</p> : null}
      {erro ? <p className={styles.aviso}>{erro}</p> : null}
      {naoEncontrado ? (
        <div className={styles.vazio}>
          <p>Esta pessoa não está disponível no ranking.</p>
          <Link href="/ranking">Voltar ao ranking</Link>
        </div>
      ) : null}
      {dados && malha && !carregando ? (
        <>
          <Link href={`/perfil/${encodeURIComponent(dados.pessoa.uid)}`} className={styles.linhaPlacar}>
            {dados.pessoa.fotoUrl ? (
              <img src={dados.pessoa.fotoUrl} alt="" className={styles.foto} referrerPolicy="no-referrer" />
            ) : (
              <span className={styles.fotoVazia} aria-hidden>
                <span className="material-symbols-outlined">person</span>
              </span>
            )}
            <span className={styles.textosLinha}>
              <span className={styles.apelido}>{dados.pessoa.apelido}</span>
              <span className={styles.metaPino}>
                {pluralizar(dados.municipios.length, "cidade", "cidades")} ·{" "}
                {Math.round(dados.kmTotal).toLocaleString("pt-BR")} km ·{" "}
                {pluralizar(dados.paises.length, "país", "países")}
              </span>
            </span>
            <span className="material-symbols-outlined" aria-hidden>
              chevron_right
            </span>
          </Link>
          {dados.municipios.length > 0 ? (
            <MapaAreasRodadas malha={malha} municipios={dados.municipios} />
          ) : (
            <p className={styles.aviso}>Ainda não rodou com o app.</p>
          )}
          {dados.municipios.length > 0 ? (
            <ul className={styles.ufsPessoa}>
              {ufsDoPlacar(dados.porEstado).map((uf) => (
                <li key={uf}>
                  <strong>{percentualEstado(dados.porEstado, dados.totaisEstado, uf)}%</strong>
                  <span>{uf}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {dados.municipios.length > 0 ? (
            <section className={styles.secao}>
              <h2 className={styles.tituloSecao}>Cidades</h2>
              <ul className={styles.cidadesPorUf}>
                {cidadesPorEstado(malha, dados.municipios).map((g) => (
                  <li key={g.uf}>
                    <strong>{g.uf}</strong> · {g.nomes.join(", ")}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {dados.paises.length > 0 ? (
            <section className={styles.secao}>
              <h2 className={styles.tituloSecao}>Países</h2>
              <ul className={styles.paisesPessoa}>
                {dados.paises.map((p) => (
                  <li
                    key={p.codigo}
                    className={`${styles.paisPessoa} ${p.codigo === "BR" ? "" : styles.paisEstrangeiro}`}
                  >
                    <MiniaturaBandeira codigo={p.codigo} nome={p.nome} altura={22} />
                    {p.nome}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
};
