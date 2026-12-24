"use client";

import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import { BandeirasToque } from "@/components/bandeiras/BandeirasToque";
import type { DestaqueRanking, PessoaDesbravada, RegiaoExterior } from "@/types/ranking-publico";
import { textoPercentualEstado, ufsDoPlacar, type Malha } from "@/lib/desbravado/desbravado";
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

/** Províncias/estados de fora agrupados por país, em ordem alfabética. */
export const regioesPorPais = (exterior: RegiaoExterior[]): { pais: string; nomes: string[] }[] => {
  const porPais = new Map<string, string[]>();
  for (const r of exterior) {
    // Microestado: a "região" é o próprio país.
    const nomes = porPais.get(r.pais) ?? [];
    porPais.set(r.pais, r.nome === r.pais ? nomes : [...nomes, r.nome]);
  }
  return [...porPais.entries()]
    .map(([pais, nomes]) => ({ pais, nomes: nomes.sort((a, b) => a.localeCompare(b, "pt-BR")) }))
    .sort((a, b) => a.pais.localeCompare(b.pais, "pt-BR"));
};

const NOME_MEDALHA = { ouro: "Ouro", prata: "Prata", bronze: "Bronze" } as const;
const ICONE_MEDALHA = { ouro: "workspace_premium", prata: "workspace_premium", bronze: "workspace_premium" } as const;
const CLASSE_MEDALHA = {
  ouro: styles.medalhaOuro,
  prata: styles.medalhaPrata,
  bronze: styles.medalhaBronze,
} as const;
const NOME_RANKING: Record<DestaqueRanking["tipo"], string> = {
  km: "km rodados",
  paises: "países",
  cidades: "cidades",
};

/** Parabéns para quem está entre os 3 primeiros de algum ranking (não aparece fora do pódio). */
export const Parabens = ({ dados }: { dados: PessoaDesbravada }) => {
  const destaques = dados.destaques ?? [];
  if (destaques.length === 0) return null;
  return (
    <section className={styles.parabens} aria-label="Destaque no ranking">
      {destaques.map((d) => (
        <p key={d.tipo} className={styles.parabensLinha}>
          <span
            className={`material-symbols-outlined ${styles.medalha} ${CLASSE_MEDALHA[d.medalha]}`}
            aria-hidden
          >
            {ICONE_MEDALHA[d.medalha]}
          </span>
          <span>
            {dados.eu ? "Parabéns, você está" : `Parabéns, ${dados.pessoa.apelido}! Está`} em{" "}
            <strong>
              {d.posicao}º lugar {NOME_MEDALHA[d.medalha]}
            </strong>{" "}
            em {NOME_RANKING[d.tipo]}
          </span>
        </p>
      ))}
    </section>
  );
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
              <Foto src={dados.pessoa.fotoUrl} tamanho="mini" alt="" className={styles.foto} referrerPolicy="no-referrer" />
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
          <Parabens dados={dados} />
          {dados.municipios.length > 0 || (dados.exterior?.length ?? 0) > 0 ? (
            <MapaAreasRodadas malha={malha} municipios={dados.municipios} exterior={dados.exterior} />
          ) : (
            <p className={styles.aviso}>Ainda não rodou com o app.</p>
          )}
          {dados.municipios.length > 0 ? (
            <ul className={styles.ufsPessoa}>
              {ufsDoPlacar(dados.porEstado).map((uf) => (
                <li key={uf}>
                  <strong>{textoPercentualEstado(dados.porEstado, dados.totaisEstado, uf)}</strong>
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
          {dados.exterior && dados.exterior.length > 0 ? (
            <section className={styles.secao}>
              <h2 className={styles.tituloSecao}>Fora do Brasil</h2>
              <ul className={styles.cidadesPorUf}>
                {regioesPorPais(dados.exterior).map((g) => (
                  <li key={g.pais}>
                    <strong>{g.pais}</strong>
                    {g.nomes.length > 0 ? ` · ${g.nomes.join(", ")}` : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {(dados.bandeiras?.estados.length ?? 0) > 0 ? (
            <section className={styles.secao}>
              <h2 className={styles.tituloSecao}>Estados</h2>
              <BandeirasToque bandeiras={dados.bandeiras?.estados ?? []} altura={26} />
            </section>
          ) : null}
          {dados.paises.length > 0 ? (
            <section className={styles.secao}>
              <h2 className={styles.tituloSecao}>Países</h2>
              <BandeirasToque
                bandeiras={dados.bandeiras?.paises ?? dados.paises}
                altura={26}
              />
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
};
