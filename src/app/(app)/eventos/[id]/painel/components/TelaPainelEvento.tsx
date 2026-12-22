"use client";

import Link from "next/link";
import { useState } from "react";
import { AvisoVisaoAdmin } from "@/components/painel/AvisoVisaoAdmin";
import { BlocoTravado } from "@/components/painel/BlocoTravado";
import { CartoesMetrica } from "@/components/painel/CartoesMetrica";
import { GraficoBarras } from "@/components/painel/GraficoBarras";
import { liberacaoService } from "@/lib/liberacao.service";
import painelStyles from "@/components/painel/painel.module.css";
import { usePainelEvento } from "../hooks/usePainelEvento";
import styles from "../painel.module.css";

const diaCurto = (ymd: string): string => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
const desdeBr = (ymd: string): string => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}`;

/** SPEC 091 AP13 — painel do organizador: só o que o app capta sozinho. */
export const TelaPainelEvento = ({ id }: { id: string }) => {
  const { painel, erro, carregando } = usePainelEvento(id);
  const [comoDono, setComoDono] = useState(false);
  const travado = comoDono && painel?.visaoAdmin?.liberado === false;
  const voltar = `/eventos/${encodeURIComponent(id)}`;
  const queroLiberar = async () => {
    await liberacaoService.pedir({ tipo: "pessoa" });
  };

  return (
    <div className={styles.tela}>
      <header className={styles.cabecalho}>
        <Link href={voltar} className={styles.voltar} aria-label="Voltar ao evento">
          <span className="material-symbols-outlined" aria-hidden>
            arrow_back
          </span>
        </Link>
        <h1 className={styles.titulo}>Painel do evento</h1>
      </header>
      {carregando ? <p className={styles.subtitulo}>Carregando...</p> : null}
      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
      {painel ? (
        <>
          <p className={styles.subtitulo}>{painel.evento.titulo}</p>
          {painel.visaoAdmin ? (
            <AvisoVisaoAdmin
              quem="organizador"
              liberado={painel.visaoAdmin.liberado}
              comoDono={comoDono}
              onTrocar={() => setComoDono((v) => !v)}
            />
          ) : null}
          <CartoesMetrica
            itens={[
              { rotulo: "Inscritos", valor: painel.inscritos.total },
              { rotulo: "Pedidos pendentes", valor: painel.pendentes },
              { rotulo: "Convites enviados", valor: painel.convites.enviados },
              {
                rotulo: "Convites aceitos",
                valor: painel.convites.aceitos,
                apoio: "Convidados que depois se inscreveram",
              },
              {
                rotulo: "Avaliações",
                valor: painel.avaliacoes.total,
                apoio: painel.avaliacoes.total > 0 ? `Nota ${painel.avaliacoes.nota.toFixed(1)}` : undefined,
              },
              { rotulo: "Álbuns publicados", valor: painel.albuns },
              {
                rotulo: "Visualizações no app",
                valor: painel.visualizacoes.total,
                apoio: `Contando desde ${desdeBr(painel.visualizacoes.desde)}`,
              },
            ]}
          />
          {painel.inscritos.porDia.length > 0 ? (
            <section className={painelStyles.secao}>
              <h2 className={painelStyles.secaoTitulo}>Inscritos por dia</h2>
              <GraficoBarras
                descricao="Inscritos por dia"
                pontos={painel.inscritos.porDia.map((d) => ({ rotulo: diaCurto(d.ymd), valor: d.total }))}
              />
            </section>
          ) : null}
          {painel.completo && !travado ? (
            <>
              <section className={painelStyles.secao}>
                <h2 className={painelStyles.secaoTitulo}>Visualizações até a inscrição</h2>
                <GraficoBarras
                  descricao="Visualizações por dia"
                  pontos={painel.completo.porDia.map((d) => ({
                    rotulo: diaCurto(d.ymd),
                    valor: d.visualizacoes,
                  }))}
                />
                <ul className={painelStyles.lista}>
                  <li className={painelStyles.linhaLista}>
                    <span>Visualizações</span>
                    <strong>{painel.completo.funil.visualizacoes}</strong>
                  </li>
                  <li className={painelStyles.linhaLista}>
                    <span>Inscritos</span>
                    <strong>{painel.completo.funil.inscritos}</strong>
                  </li>
                  <li className={painelStyles.linhaLista}>
                    <span>Conversão</span>
                    <strong>
                      {painel.completo.funil.taxaPercentual === null
                        ? "—"
                        : `${painel.completo.funil.taxaPercentual.toLocaleString("pt-BR")}%`}
                    </strong>
                  </li>
                </ul>
              </section>
              <section className={painelStyles.secao}>
                <h2 className={painelStyles.secaoTitulo}>Origem do público</h2>
                <CartoesMetrica
                  itens={[
                    { rotulo: "Aberturas do link", valor: painel.completo.origem.link },
                    { rotulo: "Cliques em Comprar ingresso", valor: painel.completo.origem.ingresso },
                    { rotulo: "Compartilhamentos", valor: painel.completo.origem.compartilhou },
                  ]}
                />
              </section>
            </>
          ) : (
            <>
              <BlocoTravado
                titulo="Gráfico por dia e funil"
                descricao="Visualizações até a inscrição, com a porcentagem de quem se inscreveu."
                onQueroLiberar={travado ? undefined : queroLiberar}
              />
              <BlocoTravado
                titulo="Origem do público"
                descricao="Aberturas do link, cliques em Comprar ingresso e compartilhamentos."
                onQueroLiberar={travado ? undefined : queroLiberar}
              />
            </>
          )}
          <p className={painelStyles.aviso}>
            Os números novos começam a contar a partir de {desdeBr(painel.visualizacoes.desde)}. A
            contagem de quem abre o link sem estar logado é aproximada.
          </p>
        </>
      ) : null}
    </div>
  );
};
