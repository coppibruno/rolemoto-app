"use client";

import { ehMochilinha, tipoContaDe } from "@/lib/mochilinha";
import type { TipoConta, Usuario } from "@/types/user";
import { useFormularioPerfil } from "../hooks/useFormularioPerfil";
import {
  CONFIRMA_VIRAR_MOCHILINHA,
  CONFIRMA_VIRAR_PILOTO,
  HINT_CIDADE,
} from "../constants";
import { CampoTexto } from "./CampoTexto";
import { CartaoIdentidade } from "./CartaoIdentidade";
import { SecaoGaragem } from "./SecaoGaragem";
import { SecaoMochilinhaPerfil } from "./SecaoMochilinhaPerfil";
import { SeletorPilotagem } from "./SeletorPilotagem";
import styles from "../perfil.module.css";

type Props = {
  usuario: Usuario;
  onSalvo: () => void;
  onCancelar: () => void;
};

export const FormularioPerfil = ({ usuario, onSalvo, onCancelar }: Props) => {
  const form = useFormularioPerfil(usuario, onSalvo);
  const mochilinha = ehMochilinha(form.tipoConta);

  // SPEC 070 §2.3: trocar de tipo encerra vínculos; confirma antes de mudar.
  const trocarTipoConta = (proximo: TipoConta) => {
    if (proximo !== tipoContaDe(usuario.tipoConta)) {
      const aviso =
        proximo === "mochilinha" ? CONFIRMA_VIRAR_MOCHILINHA : CONFIRMA_VIRAR_PILOTO;
      if (!window.confirm(aviso)) return;
    }
    form.setTipoConta(proximo);
  };

  return (
    <form className={styles.formulario} onSubmit={form.salvar} noValidate>
      <CartaoIdentidade
        nome={form.nome}
        apelido={form.apelido}
        previewUrl={form.foto.previewUrl}
        erroFoto={form.foto.erro ?? form.erros.foto}
        desabilitado={form.salvando}
        inputRef={form.foto.inputRef}
        onAbrirSeletor={form.foto.abrirSeletor}
        onSelecionarFoto={form.foto.aoSelecionarArquivo}
      />

      <div className={styles.secaoCabecalho}>
        <span className={styles.secaoBarra} />
        <h2 className={styles.secaoTitulo}>{mochilinha ? "Seus dados" : "Dados do Piloto"}</h2>
      </div>

      <CampoTexto
        id="nome-completo"
        label="Nome Completo"
        hint="obrigatório"
        hintDestaque
        icone="person"
        valor={form.nome}
        onChange={form.setNome}
        erro={form.erros.nome}
        desabilitado={form.salvando}
        autoComplete="name"
      />

      <CampoTexto
        id="apelido"
        label="Apelido"
        hint="opcional · visível no comboio"
        icone="alternate_email"
        valor={form.apelido}
        onChange={form.setApelido}
        erro={form.erros.apelido}
        desabilitado={form.salvando}
      />

      <SecaoGaragem
        moto={form.moto}
        tipoMoto={form.tipoMoto}
        garupaFrequente={form.garupaFrequente}
        onMoto={form.setMoto}
        onTipoMoto={form.setTipoMoto}
        onGarupa={form.setGarupaFrequente}
        tipoConta={form.tipoConta}
        onTipoConta={trocarTipoConta}
        erroMoto={form.erros.moto}
        erroTipoMoto={form.erros.tipoMoto}
        desabilitado={form.salvando}
      />

      <SecaoMochilinhaPerfil
        tipoContaPendente={form.tipoConta !== tipoContaDe(usuario.tipoConta)}
      />

      <CampoTexto
        id="cidade"
        label="Cidade"
        hint={HINT_CIDADE}
        icone="location_city"
        valor={form.cidade}
        onChange={form.setCidade}
        erro={form.erros.cidade}
        desabilitado={form.salvando}
        autoComplete="address-level2"
      />

      {mochilinha ? null : (
        <SeletorPilotagem
          valor={form.pilotagem}
          onChange={form.setPilotagem}
          erro={form.erros.pilotagem}
          desabilitado={form.salvando}
        />
      )}

      {form.erroGeral ? (
        <p className={styles.erroGeral} role="alert">
          <span className="material-symbols-outlined">warning</span>
          {form.erroGeral}
        </p>
      ) : null}

      <div className={styles.acoes}>
        <button type="submit" className={styles.botaoSalvar} disabled={form.salvando}>
          {form.salvando ? (
            <span className={styles.spinner} />
          ) : (
            <span className="material-symbols-outlined">save</span>
          )}
          {form.salvando ? "Salvando..." : "Salvar Alterações"}
        </button>
        <button
          type="button"
          className={styles.botaoSair}
          onClick={onCancelar}
          disabled={form.salvando}
        >
          Cancelar
        </button>
      </div>
    </form>
  );
};
