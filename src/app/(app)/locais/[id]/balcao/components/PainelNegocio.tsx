"use client";

import { useState } from "react";
import { AvisoVisaoAdmin } from "@/components/painel/AvisoVisaoAdmin";
import { BlocoTravado } from "@/components/painel/BlocoTravado";
import { CartoesMetrica } from "@/components/painel/CartoesMetrica";
import { GraficoBarras } from "@/components/painel/GraficoBarras";
import painelStyles from "@/components/painel/painel.module.css";
import { liberacaoService } from "@/lib/liberacao.service";
import type { BalcaoLocal, PainelNegocio as Painel } from "@/types/oferta-local";

const diaCurto = (ymd: string): string => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;

type Props = { localId: string; painel: Painel; visaoAdmin?: BalcaoLocal["visaoAdmin"] };

/** SPEC 092 AM15 — painel do dono: básico livre, o resto só para assinante. */
export const PainelNegocio = ({ localId, painel, visaoAdmin }: Props) => {
  const [comoDono, setComoDono] = useState(false);
  const travado = comoDono && visaoAdmin?.liberado === false;
  const { basico } = painel;
  const premium = travado ? null : painel.premium;
  const queroLiberar = async () => {
    await liberacaoService.pedir({ tipo: "negocio", id: localId });
  };
  const bloqueado = (chave: Painel["bloqueado"][number]) => travado || painel.bloqueado.includes(chave);

  return (
    <>
      {visaoAdmin ? (
        <AvisoVisaoAdmin
          quem="dono"
          liberado={visaoAdmin.liberado}
          comoDono={comoDono}
          onTrocar={() => setComoDono((v) => !v)}
        />
      ) : null}
      <section className={painelStyles.secao} aria-label="Painel do negócio">
        <h2 className={painelStyles.secaoTitulo}>Painel</h2>
        <CartoesMetrica
          itens={[
            { rotulo: "Abertos hoje", valor: basico.hoje.cuponsAbertos },
            { rotulo: "Usados hoje", valor: basico.hoje.cuponsUsados },
            { rotulo: "Abertos em 7 dias", valor: basico.seteDias.cuponsAbertos },
            { rotulo: "Usados em 7 dias", valor: basico.seteDias.cuponsUsados },
            { rotulo: "Abertos em 30 dias", valor: basico.trintaDias.cuponsAbertos },
            { rotulo: "Usados em 30 dias", valor: basico.trintaDias.cuponsUsados },
            { rotulo: "Check-ins em 7 dias", valor: basico.seteDias.checkins },
            { rotulo: "Check-ins em 30 dias", valor: basico.trintaDias.checkins },
            {
              rotulo: "Avaliações",
              valor: basico.totalAvaliacoes,
              apoio: basico.totalAvaliacoes > 0 ? `Nota ${basico.nota.toFixed(1)}` : undefined,
            },
          ]}
        />
      </section>
      {premium ? (
        <>
          <section className={painelStyles.secao}>
            <h2 className={painelStyles.secaoTitulo}>Visitas por dia</h2>
            <GraficoBarras
              descricao="Visitas ao negócio por dia"
              pontos={premium.visitasPorDia.map((d) => ({ rotulo: diaCurto(d.ymd), valor: d.visitas }))}
            />
            <CartoesMetrica itens={[{ rotulo: "Favoritos", valor: premium.favoritos }]} />
          </section>
          <section className={painelStyles.secao}>
            <h2 className={painelStyles.secaoTitulo}>Ofertas mais pedidas</h2>
            <ul className={painelStyles.lista}>
              {premium.ofertas.map((o) => (
                <li key={o.ofertaId} className={painelStyles.linhaLista}>
                  <span>{o.titulo}</span>
                  <strong>
                    {o.cuponsAbertos} {o.cuponsAbertos === 1 ? "aberto" : "abertos"} · {o.cuponsUsados}{" "}
                    {o.cuponsUsados === 1 ? "usado" : "usados"}
                  </strong>
                </li>
              ))}
            </ul>
          </section>
          <section className={painelStyles.secao}>
            <h2 className={painelStyles.secaoTitulo}>Histórico semanal</h2>
            <GraficoBarras
              descricao="Cupons abertos por semana"
              pontos={[...premium.historico]
                .reverse()
                .map((h) => ({ rotulo: diaCurto(h.inicio), valor: h.cuponsAbertos }))}
            />
          </section>
          <section className={painelStyles.secao}>
            <h2 className={painelStyles.secaoTitulo}>Resumo da semana passada</h2>
            <p className={painelStyles.travadoTexto}>
              {premium.resumoSemanal.texto}. {premium.resumoSemanal.visitas} visitas.
            </p>
          </section>
        </>
      ) : (
        <>
          {bloqueado("visitas_favoritos") ? (
            <BlocoTravado
              titulo="Visitas e favoritos"
              descricao="Quantas pessoas abriram o seu negócio, dia a dia, e quantas favoritaram."
              onQueroLiberar={travado ? undefined : queroLiberar}
            />
          ) : null}
          {bloqueado("ofertas") || bloqueado("historico") || bloqueado("resumo") ? (
            <BlocoTravado
              titulo="Ofertas, histórico e resumo semanal"
              descricao="Quais ofertas mais rendem cupons, o histórico das semanas e o resumo da semana passada."
              onQueroLiberar={travado ? undefined : queroLiberar}
            />
          ) : null}
        </>
      )}
    </>
  );
};
