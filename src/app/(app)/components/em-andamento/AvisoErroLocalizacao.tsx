"use client";

import { ModalEconomiaBateria } from "@/app/(app)/gravar-role/components/ModalEconomiaBateria";
import { useCompartilhamentoAoVivo } from "./CompartilhamentoAoVivoProvider";
import styles from "./em-andamento.module.css";

/** Erro ao ligar a localização do rolê: economia de bateria ou permissão. */
export const AvisoErroLocalizacao = () => {
  const { erro, limparErro, abrirAjustesEconomia, abrirAjustes, compartilhar } =
    useCompartilhamentoAoVivo();
  if (!erro) return null;

  if (erro.codigo === "economia_bateria") {
    return (
      <ModalEconomiaBateria
        dica={erro.dica ?? "Desative a economia e volte aqui para tocar em Iniciar localização de novo."}
        onDesativar={() => void abrirAjustesEconomia()}
        onFechar={limparErro}
      />
    );
  }

  return (
    <div className={styles.erroLocalizacao} role="alert" data-banner-inferior>
      <span>{erro.mensagem}</span>
      {erro.dica ? <small className={styles.erroDetalhe}>{erro.dica}</small> : null}
      <div className={styles.acoes}>
        {erro.codigo === "falha_inicio" ? (
          <button type="button" className={styles.acaoPrimaria} onClick={() => void compartilhar()}>
            Tentar de novo
          </button>
        ) : null}
        {erro.codigo === "permissao_background" ? (
          <button type="button" className={styles.acaoPrimaria} onClick={() => void abrirAjustes()}>
            Abrir ajustes
          </button>
        ) : null}
        <button type="button" className={styles.acao} onClick={limparErro}>
          Fechar
        </button>
      </div>
    </div>
  );
};
