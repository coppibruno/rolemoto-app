"use client";

import { OPCOES_CATEGORIA_SERVICO } from "@/lib/categoria-servico";
import type { TipoLocal } from "@/types/local";
import { useFormularioCriarLocal } from "../hooks/useFormularioCriarLocal";
import { BotaoCancelar } from "./BotaoCancelar";
import { BotaoSalvarLocal } from "./BotaoSalvarLocal";
import { CampoEnderecoLocal } from "./CampoEnderecoLocal";
import { CampoNomeLocal } from "./CampoNomeLocal";
import { FotosFachada } from "./FotosFachada";
import { ListaFacilidades } from "./ListaFacilidades";
import { SeletorCategoriaLocal } from "./SeletorCategoriaLocal";
import { SeletorHorarioLocal } from "./SeletorHorarioLocal";
import { ToastSucesso } from "./ToastSucesso";
import styles from "../criar-local.module.css";

type Props = {
  tipo?: TipoLocal;
};

export const FormularioCriarLocal = ({ tipo = "local" }: Props) => {
  const form = useFormularioCriarLocal(tipo);
  const servico = tipo === "servico";
  const desabilitado = form.salvando;

  return (
    <form className={styles.formulario} onSubmit={form.salvar} noValidate>
      <CampoNomeLocal
        valor={form.nome}
        onChange={form.setNome}
        erro={form.erros.nome}
        desabilitado={desabilitado}
      />
      <CampoEnderecoLocal
        campo={form.endereco}
        erro={form.erros.endereco}
        desabilitado={desabilitado}
      />
      <SeletorCategoriaLocal
        valor={form.categoria}
        onChange={form.setCategoria}
        erro={form.erros.categoria}
        desabilitado={desabilitado}
        {...(servico
          ? { opcoes: OPCOES_CATEGORIA_SERVICO, rotulo: "Categoria do Serviço *" }
          : {})}
      />
      {servico ? null : (
        <ListaFacilidades
          valores={form.facilidades}
          onAlternar={form.alternarFacilidade}
          desabilitado={desabilitado}
        />
      )}
      <SeletorHorarioLocal
        aberto24h={form.aberto24h}
        horarios={form.horarios}
        onMudarModo={form.setAberto24h}
        onMudarDia={form.atualizarHorario}
        erro={form.erros.horario}
        desabilitado={desabilitado}
      />
      <FotosFachada
        fotos={form.foto.fotos}
        podeAnexar={form.foto.podeAnexar}
        erro={form.foto.erro ?? form.erros.foto}
        desabilitado={desabilitado}
        inputRef={form.foto.inputRef}
        onAbrirSeletor={form.foto.abrirSeletor}
        onAdicionar={form.foto.adicionar}
        onRemover={form.foto.remover}
      />
      {form.erroGeral ? (
        <p className={styles.erroGeral} role="alert">
          <span className="material-symbols-outlined">warning</span>
          {form.erroGeral}
        </p>
      ) : null}
      <div className={styles.acoes}>
        <BotaoSalvarLocal
          salvando={form.salvando}
          rotulo={servico ? "Salvar Serviço" : undefined}
        />
        <BotaoCancelar desabilitado={desabilitado} />
      </div>
      <ToastSucesso
        visivel={form.sucesso}
        {...(servico
          ? {
              titulo: "Serviço cadastrado!",
              subtitulo: "Já aparece para todos em Serviços.",
            }
          : {})}
      />
    </form>
  );
};
