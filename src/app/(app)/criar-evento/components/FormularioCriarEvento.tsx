"use client";

import type { EventoDetalhe } from "@/types/evento";
import type { SerieEvento } from "@/types/serie-evento";
import { pluralDiaSemana } from "@/lib/rotulo-dia-semana";
import { CTA_PUBLICAR, CTA_PUBLICANDO } from "../constants";
import { useFormularioCriarEvento } from "../hooks/useFormularioCriarEvento";
import { BannerRaio } from "./BannerRaio";
import { CampoDataHorarios } from "./CampoDataHorarios";
import { CamposEncontroSemanal } from "./CamposEncontroSemanal";
import { CampoInformacoes } from "./CampoInformacoes";
import { CampoLinkIngresso } from "./CampoLinkIngresso";
import { CampoLocalEvento } from "./CampoLocalEvento";
import { CampoMotoclubeEvento } from "./CampoMotoclubeEvento";
import { CampoCupomEvento } from "./CampoCupomEvento";
import { CampoPontoOficial } from "./CampoPontoOficial";
import { CampoNomeEvento } from "./CampoNomeEvento";
import { FotoFlyer } from "./FotoFlyer";
import { LeituraFlyer, MarcaConfira } from "./LeituraFlyer";
import { ListaAtracoes } from "./ListaAtracoes";
import { SeletorAcesso } from "./SeletorAcesso";
import { SeletorParticipacao } from "./SeletorParticipacao";
import { SeletorTipoEvento } from "./SeletorTipoEvento";
import { ToastSucesso } from "./ToastSucesso";
import styles from "../criar-evento.module.css";

type Props = {
  serieInicial?: SerieEvento;
  eventoInicial?: EventoDetalhe;
};

export const FormularioCriarEvento = ({ serieInicial, eventoInicial }: Props) => {
  const form = useFormularioCriarEvento(serieInicial, eventoInicial);
  const conferir = form.lerFlyer.estado === "lido" ? form.lerFlyer.conferir : [];
  const cta = eventoInicial
    ? "Salvar alterações"
    : form.editando
    ? "Salvar encontro"
    : form.todaSemana
      ? "Publicar encontro"
      : CTA_PUBLICAR;

  return (
    <>
      <form className={styles.formulario} onSubmit={form.publicar} noValidate>
        <FotoFlyer
          titulo={form.editando ? undefined : "Tenho o flyer?"}
          previewUrl={form.foto.previewUrl}
          erro={form.foto.erro ?? form.erros.foto}
          desabilitado={form.publicando}
          inputRef={form.foto.inputRef}
          onAbrirSeletor={form.foto.abrirSeletor}
          onSelecionar={form.selecionarFlyer}
          onRemover={form.removerFlyer}
        />
        {form.editando ? null : (
          <LeituraFlyer
            leitura={form.lerFlyer}
            temImagem={Boolean(form.foto.arquivo)}
            onLerDeNovo={() => form.lerFlyer.lerDeNovo(form.foto.arquivo)}
            desabilitado={form.publicando}
          />
        )}
        <MarcaConfira ativo={conferir.includes("Nome")}>
          <CampoNomeEvento
            valor={form.titulo}
            onChange={form.setTitulo}
            erro={form.erros.titulo}
            desabilitado={form.publicando}
          />
        </MarcaConfira>
        <CampoMotoclubeEvento
          admin={form.admin}
          clubeDoLider={form.clubeDoLider}
          liderPodeAberto={form.liderPodeAberto}
          valor={form.motoclubeId}
          onChange={form.setMotoclubeId}
          desabilitado={form.publicando}
        />
        <MarcaConfira ativo={conferir.includes("Tipo")}>
          <SeletorTipoEvento
            valor={form.tipo}
            onChange={form.setTipo}
            erro={form.erros.tipo}
            desabilitado={form.publicando}
          />
        </MarcaConfira>
        <CampoPontoOficial
          valor={form.pontoOficialId}
          onChange={(ponto) => {
            form.setPontoOficialId(ponto?.id ?? null);
            if (ponto) form.local.aplicarPontoOficial(ponto);
          }}
          desabilitado={form.publicando}
        />
        <CampoCupomEvento
          localId={form.pontoOficialId}
          admin={form.admin}
          todaSemana={form.todaSemana}
          valor={form.cupomEvento}
          onChange={form.setCupomEvento}
          desabilitado={form.publicando}
        />
        <MarcaConfira ativo={conferir.includes("Endereço (escolha na lista)")}>
          <CampoLocalEvento
            campo={form.local}
            erro={form.erros.local}
            desabilitado={form.publicando}
          />
        </MarcaConfira>
        <div className={styles.campo}>
          <button
            type="button"
            role="switch"
            aria-checked={form.todaSemana}
            className={`${styles.interruptor} ${form.todaSemana ? styles.interruptorAtivo : ""}`}
            onClick={() => form.setTodaSemana((atual) => !atual)}
            disabled={form.publicando || form.editando || Boolean(eventoInicial)}
          >
            <span className={styles.interruptorTrilho} aria-hidden>
              <span className={styles.interruptorBolinha} />
            </span>
            Toda semana
          </button>
        </div>
        {form.todaSemana ? (
          <CamposEncontroSemanal
            diaSemana={form.diaSemana}
            horaAbertura={form.horaAbertura}
            horaEncerramento={form.horaEncerramento}
            aPartirDe={form.aPartirDe}
            onDia={form.setDiaSemana}
            onAbertura={form.setHoraAbertura}
            onEncerramento={form.setHoraEncerramento}
            onAPartirDe={form.setAPartirDe}
            erroDia={form.erros.diaSemana}
            erroAbertura={form.erros.horaAbertura}
            erroEncerramento={form.erros.horaEncerramento}
            erroAPartirDe={form.erros.aPartirDe}
            desabilitado={form.publicando}
            apoio={
              form.editando && form.diaSemana !== null
                ? `Vale para as próximas ${pluralDiaSemana(form.diaSemana)} em que ninguém se inscreveu.`
                : undefined
            }
          />
        ) : (
        <MarcaConfira ativo={conferir.includes("Data e hora")}>
          <CampoDataHorarios
            dataEvento={form.dataEvento}
            horaAbertura={form.horaAbertura}
            dataEncerramento={form.dataEncerramento}
            horaEncerramento={form.horaEncerramento}
            onChangeData={form.setDataEvento}
            onChangeAbertura={form.setHoraAbertura}
            onChangeDataEncerramento={form.setDataEncerramento}
            onChangeEncerramento={form.setHoraEncerramento}
            erroData={form.erros.dataEvento}
            erroAbertura={form.erros.horaAbertura}
            erroDataEncerramento={form.erros.dataEncerramento}
            erroEncerramento={form.erros.horaEncerramento}
            desabilitado={form.publicando}
          />
        </MarcaConfira>
        )}
        <SeletorParticipacao
          comClube={Boolean(form.motoclubeId)}
          valor={form.participacao}
          onChange={form.setParticipacao}
          desabilitado={form.publicando}
        />
        {form.participacao === "aberto" ? (
          <MarcaConfira ativo={conferir.includes("Acesso")}>
            <SeletorAcesso
              valor={form.acesso}
              onChange={form.setAcesso}
              erro={form.erros.acesso}
              desabilitado={form.publicando}
            />
          </MarcaConfira>
        ) : null}
        {form.participacao === "aberto" && form.acesso === "ingresso" ? (
          <MarcaConfira ativo={conferir.includes("Link do ingresso")}>
            <CampoLinkIngresso
              valor={form.linkIngresso}
              onChange={form.setLinkIngresso}
              erro={form.erros.linkIngresso}
              desabilitado={form.publicando}
            />
          </MarcaConfira>
        ) : null}
        <ListaAtracoes
          valores={form.atracoes}
          onToggle={form.alternarAtracao}
          desabilitado={form.publicando}
        />
        <CampoInformacoes
          valor={form.informacoes}
          onChange={form.setInformacoes}
          erro={form.erros.informacoes}
          desabilitado={form.publicando}
        />
        <BannerRaio />
        {form.erroGeral ? (
          <p className={styles.erroGeral} role="alert">
            <span className="material-symbols-outlined">warning</span>
            {form.erroGeral}
          </p>
        ) : null}
        <button
          type="submit"
          className={styles.botaoPublicar}
          disabled={form.publicando}
        >
          {form.publicando ? (
            <span className={`material-symbols-outlined ${styles.girando}`}>
              autorenew
            </span>
          ) : (
            <span className="material-symbols-outlined">publish</span>
          )}
          {form.publicando ? CTA_PUBLICANDO : cta}
        </button>
      </form>
      <ToastSucesso visivel={form.sucesso} />
    </>
  );
};
