"use client";

import { useEffect, useState } from "react";
import { publicarContextoExplorar } from "@/lib/botao-mapa/botao-mapa";
import type { CategoriaServico } from "@/types/local";
import { useAuth } from "@/hooks/useAuth";
import { ehFotografo, temPermissao } from "@/lib/organizador";
import { useEstadoRetorno } from "@/hooks/useEstadoRetorno";
import { QUANDO_PADRAO } from "../constants";
import { abaDoLink, useAbaFeed } from "../hooks/useAbaFeed";
import { useContagensFeed } from "../hooks/useContagensFeed";
import { lerEstadoFeed, useFiltrosFeed } from "../hooks/useFiltrosFeed";
import { useListaEventos } from "../hooks/useListaEventos";
import { useListaFotos } from "../hooks/useListaFotos";
import { useListaLocais } from "../hooks/useListaLocais";
import { useListaServicos } from "../hooks/useListaServicos";
import { useListaRoles } from "../hooks/useListaRoles";
import { useLocalizacaoFeed } from "../hooks/useLocalizacaoFeed";
import { useRolesParticipando } from "../hooks/useRolesParticipando";
import { AvisoRolesParticipando } from "./AvisoRolesParticipando";
import { AbasFeed } from "./AbasFeed";
import { LinksAdminEventos } from "./LinksAdminEventos";
import { BarraBuscaRaio } from "./BarraBuscaRaio";
import { CabecalhoFeed } from "./CabecalhoFeed";
import { ChipDataAtiva } from "./ChipDataAtiva";
import { FiltrosData } from "./FiltrosData";
import { FiltrosRitmo } from "./FiltrosRitmo";
import { ListaEventos } from "./ListaEventos";
import { ListaFotos } from "./ListaFotos";
import { ListaLocais } from "./ListaLocais";
import { ListaServicos } from "./ListaServicos";
import { FiltrosServicosFeed } from "./FiltrosServicosFeed";
import { ListaRoles } from "./ListaRoles";
import { PainelLocalizacao } from "./PainelLocalizacao";
import { SeletorLocalizacao } from "./SeletorLocalizacao";
import styles from "../feed.module.css";

export const TelaFeed = () => {
  const { usuario } = useAuth();
  const localizacao = useLocalizacaoFeed();
  const filtros = useFiltrosFeed();
  const { aba, setAba } = useAbaFeed();
  const [categoriaServico, setCategoriaServico] = useState<CategoriaServico | null>(null);
  const retornoPronto = useEstadoRetorno(
    "feed",
    {
      aba,
      raioKm: filtros.raioKm,
      quando: filtros.quando,
      ritmo: filtros.ritmo,
      busca: filtros.busca,
      categoriaServico,
    },
    (salvo) => {
      const valido = lerEstadoFeed(salvo);
      if (!valido) return;
      // O link manda (`/explorar?aba=locais`); o estado salvo só vale sem ele.
      if (!abaDoLink()) setAba(valido.aba);
      filtros.restaurar(valido);
      setCategoriaServico(valido.categoriaServico ?? null);
    },
  );

  // SPEC 085: o botão flutuante do Mapa abre com a aba e o raio atuais.
  useEffect(() => {
    publicarContextoExplorar({ aba: aba === "fotos" ? "eventos" : aba, raioKm: filtros.raioKm });
  }, [aba, filtros.raioKm]);

  const filtrosBase = {
    ponto: localizacao.ponto,
    raioKm: filtros.raioKm,
    quando: filtros.quando,
    ritmo: filtros.ritmo,
    busca: filtros.buscaDebounced,
  };

  const contagens = useContagensFeed(filtrosBase);

  const listaRoles = useListaRoles({
    ...filtrosBase,
    ativo: retornoPronto && aba === "roles",
  });
  const listaEventos = useListaEventos({
    ponto: localizacao.ponto,
    raioKm: filtros.raioKm,
    quando: filtros.quando,
    busca: filtros.buscaDebounced,
    ativo: retornoPronto && aba === "eventos",
  });
  const listaFotos = useListaFotos({
    ponto: localizacao.ponto,
    raioKm: filtros.raioKm,
    busca: filtros.buscaDebounced,
    ativo: retornoPronto && aba === "fotos",
  });
  const listaLocais = useListaLocais({
    ponto: localizacao.ponto,
    raioKm: filtros.raioKm,
    busca: filtros.buscaDebounced,
    ativo: retornoPronto && aba === "locais",
  });

  const listaServicos = useListaServicos({
    ponto: localizacao.ponto,
    raioKm: filtros.raioKm,
    busca: filtros.buscaDebounced,
    categoria: categoriaServico,
    ativo: retornoPronto && aba === "servicos",
  });

  const rolesParticipando = useRolesParticipando(Boolean(usuario) && aba === "roles");

  const semPonto = !localizacao.ponto;
  const mostrarQuando = aba === "roles" || aba === "eventos";
  const mostrarRitmo = aba === "roles";
  const mostrarCategoria = aba === "servicos";

  return (
    <div className={styles.tela}>
      <CabecalhoFeed />
      <div className={styles.corpo}>
        <PainelLocalizacao
          ponto={localizacao.ponto}
          status={localizacao.status}
          onAlterar={localizacao.abrirSeletor}
        />

        <BarraBuscaRaio
          busca={filtros.busca}
          onBusca={filtros.setBusca}
          raioKm={filtros.raioKm}
          onCiclarRaio={filtros.ciclarRaio}
        />

        <AbasFeed
          aba={aba}
          onChange={setAba}
          contagens={contagens.contagens}
          carregando={contagens.carregando}
        />

        {mostrarQuando || mostrarRitmo || mostrarCategoria ? (
          <section id="filtros-feed" className={styles.chips} aria-label="Filtros">
            {mostrarQuando ? (
              <FiltrosData
                valor={filtros.quando}
                onAlternar={filtros.alternarQuando}
                onEscolherData={filtros.escolherData}
                onLimparData={filtros.limparData}
              />
            ) : null}
            {mostrarQuando && mostrarRitmo ? (
              <span className={styles.chipsDivisor} aria-hidden />
            ) : null}
            {mostrarRitmo ? (
              <FiltrosRitmo valor={filtros.ritmo} onChange={filtros.setRitmo} />
            ) : null}
            {mostrarCategoria ? (
              <FiltrosServicosFeed valor={categoriaServico} onChange={setCategoriaServico} />
            ) : null}
          </section>
        ) : (
          <div id="filtros-feed" className={styles.filtrosAncora} />
        )}

        {!mostrarQuando && filtros.quando !== QUANDO_PADRAO ? (
          <ChipDataAtiva quando={filtros.quando} onLimpar={filtros.limparQuando} />
        ) : null}

        {aba === "roles" ? <AvisoRolesParticipando total={rolesParticipando} /> : null}

        {aba === "roles" ? (
          <ListaRoles
            itens={listaRoles.itens}
            carregando={listaRoles.carregando}
            erro={listaRoles.erro}
            semPonto={semPonto}
            raioKm={filtros.raioKm}
            onTentarDeNovo={listaRoles.recarregar}
          />
        ) : null}

        {aba === "eventos" && usuario?.admin ? <LinksAdminEventos /> : null}

        {aba === "eventos" ? (
          <ListaEventos
            itens={listaEventos.itens}
            carregando={listaEventos.carregando}
            erro={listaEventos.erro}
            semPonto={semPonto}
            ponto={localizacao.ponto}
            raioKm={filtros.raioKm}
            onTentarDeNovo={listaEventos.recarregar}
          />
        ) : null}

        {aba === "fotos" ? (
          <ListaFotos
            itens={listaFotos.itens}
            carregando={listaFotos.carregando}
            carregandoMais={listaFotos.carregandoMais}
            erro={listaFotos.erro}
            semPonto={semPonto}
            raioKm={filtros.raioKm}
            podePublicar={usuario?.admin === true || ehFotografo(usuario)}
            temMais={listaFotos.temMais}
            onCarregarMais={listaFotos.carregarMais}
            onTentarDeNovo={listaFotos.recarregar}
          />
        ) : null}

        {aba === "locais" ? (
          <ListaLocais
            itens={listaLocais.itens}
            carregando={listaLocais.carregando}
            erro={listaLocais.erro}
            semPonto={semPonto}
            ponto={localizacao.ponto}
            raioKm={filtros.raioKm}
            podeCriar={temPermissao(usuario, "criarLocal")}
            onTentarDeNovo={listaLocais.recarregar}
          />
        ) : null}

        {aba === "servicos" ? (
          <ListaServicos
            itens={listaServicos.itens}
            carregando={listaServicos.carregando}
            erro={listaServicos.erro}
            semPonto={semPonto}
            ponto={localizacao.ponto}
            raioKm={filtros.raioKm}
            podeCriar={temPermissao(usuario, "criarServico")}
            onTentarDeNovo={listaServicos.recarregar}
          />
        ) : null}
      </div>

      {localizacao.seletorAberto ? (
        <SeletorLocalizacao
          onFechar={localizacao.fecharSeletor}
          onUsarGps={localizacao.usarGps}
          onEscolher={localizacao.escolherEndereco}
        />
      ) : null}
    </div>
  );
};
