"use client";

import { OPCOES_CATEGORIA_SERVICO } from "@/lib/categoria-servico";
import { useAuth } from "@/hooks/useAuth";
import type { LocalDetalhe, TipoLocal } from "@/types/local";
import { useFormularioCriarLocal } from "../hooks/useFormularioCriarLocal";
import { AlertaDuplicados } from "./AlertaDuplicados";
import { EnderecoTravado } from "./EnderecoTravado";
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
  /** SPEC 091 AP7 — ponto existente: o formulário vira edição. */
  inicial?: LocalDetalhe;
};

export const FormularioCriarLocal = ({ tipo = "local", inicial }: Props) => {
  const form = useFormularioCriarLocal(tipo, inicial);
  const { usuario } = useAuth();
  const edicao = Boolean(inicial);
  const enderecoTravado = edicao && usuario?.admin !== true;
  const servico = tipo === "servico";
  const desabilitado = form.salvando;

  return (
    <form className={styles.formulario} onSubmit={form.salvar} noValidate>
      <CampoNomeLocal
        servico={servico}
        valor={form.nome}
        onChange={form.setNome}
        erro={form.erros.nome}
        desabilitado={desabilitado}
        {...(enderecoTravado ? { dica: "O nome só pode mudar 1 vez por mês." } : {})}
      />
      {enderecoTravado && inicial ? (
        <EnderecoTravado local={inicial} />
      ) : (
        <CampoEnderecoLocal
          campo={form.endereco}
          erro={form.erros.endereco}
          desabilitado={desabilitado}
        />
      )}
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
        onRepetirParaTodos={form.repetirParaTodosOsDias}
        erro={form.erros.horario}
        desabilitado={desabilitado}
      />
      <FotosFachada
        servico={servico}
        fotos={form.foto.fotos}
        podeAnexar={form.foto.podeAnexar}
        erro={form.foto.erro ?? form.erros.foto}
        desabilitado={desabilitado}
        onAdicionar={form.foto.adicionar}
        onRemover={form.foto.remover}
      />
      <AlertaDuplicados
        itens={form.duplicados}
        pedidoEnviadoId={form.pedidoEnviadoId}
        onEhMeu={(item) => void form.pedirDonoDoExistente(item)}
        onCriarNovo={() => void form.criarMesmoAssim()}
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
          rotulo={edicao ? "Salvar alterações" : servico ? "Salvar Serviço" : undefined}
        />
        <BotaoCancelar
          desabilitado={desabilitado}
          href={
            inicial ? `/${tipo === "servico" ? "servicos" : "locais"}/${inicial.id}` : undefined
          }
        />
      </div>
      <ToastSucesso
        visivel={form.sucesso}
        {...(edicao
          ? { titulo: "Alterações salvas!", subtitulo: "O detalhe já mostra as mudanças." }
          : servico
            ? {
                titulo: "Serviço cadastrado!",
                subtitulo: "Já aparece para todos em Serviços.",
              }
            : {})}
      />
    </form>
  );
};
