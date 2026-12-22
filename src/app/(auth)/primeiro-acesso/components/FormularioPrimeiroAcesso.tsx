"use client";

import { useFormularioPrimeiroAcesso } from "../hooks/useFormularioPrimeiroAcesso";
import { BlocoFotoPerfil } from "./BlocoFotoPerfil";
import { BotaoConcluir } from "./BotaoConcluir";
import { CabecalhoOnboarding } from "./CabecalhoOnboarding";
import { EscolhaTipoConta } from "./EscolhaTipoConta";
import { PassoEscolherPiloto } from "./PassoEscolherPiloto";
import { PassoAvisarOrganizador } from "./PassoAvisarOrganizador";
import { CampoTexto } from "./CampoTexto";
import { SecaoDadosPiloto } from "./SecaoDadosPiloto";
import { SeletorRitmoHabitual } from "./SeletorRitmoHabitual";
import { COPY } from "../constants";
import styles from "../primeiro-acesso.module.css";

export const FormularioPrimeiroAcesso = ({ next }: { next: string | null }) => {
  const form = useFormularioPrimeiroAcesso(next);
  const ocupado = form.salvando || form.concluido;
  const mochilinha = form.tipoConta === "mochilinha";
  const fotografo = form.fotografo;
  const organizador = form.tipoConta === "organizador" || fotografo;

  if (form.escolhendoPiloto) {
    return <PassoEscolherPiloto onConcluir={form.concluir} />;
  }
  if (form.avisandoOrganizador) {
    return <PassoAvisarOrganizador onConcluir={form.concluir} />;
  }

  return (
    <>
      <CabecalhoOnboarding />
      <form className={styles.formulario} onSubmit={form.salvar} noValidate>
        <EscolhaTipoConta
          valor={form.tipoConta}
          onChange={form.setTipoConta}
          desabilitado={ocupado}
        />
        {form.tipoConta === null ? null : (
          <>
            <BlocoFotoPerfil
              previewUrl={form.foto.previewUrl}
              nome={form.nome}
              erro={form.foto.erro ?? form.erros.foto}
              desabilitado={ocupado}
              onSelecionar={form.foto.aoSelecionarArquivo}
            />
            <SecaoDadosPiloto
              nome={form.nome}
              moto={form.moto}
              codigoAfiliado={form.codigoAfiliado}
              codigoVeioDoLink={form.codigoVeioDoLink}
              onNome={form.setNome}
              onMoto={form.setMoto}
              onCodigoAfiliado={form.setCodigoAfiliado}
              erroNome={form.erros.nome}
              erroMoto={form.erros.moto}
              erroCodigo={form.erros.codigoAfiliado}
              desabilitado={ocupado}
              mostrarMoto={!mochilinha && !organizador}
              extra={
                organizador ? (
                  <>
                    <CampoTexto
                      id="empresa"
                      label={fotografo ? COPY.nomeArtisticoLabel : COPY.empresaLabel}
                      icone="storefront"
                      placeholder={fotografo ? COPY.nomeArtisticoPlaceholder : COPY.empresaPlaceholder}
                      valor={form.empresa}
                      onChange={form.setEmpresa}
                      erro={form.erros.empresa}
                      desabilitado={ocupado}
                      autoComplete="organization"
                    />
                    <CampoTexto
                      id="instagram"
                      label={COPY.instagramLabel}
                      icone="alternate_email"
                      placeholder={COPY.instagramPlaceholder}
                      valor={form.instagram}
                      onChange={form.setInstagram}
                      erro={form.erros.instagram}
                      hint={COPY.instagramHint}
                      desabilitado={ocupado}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                    <label className={styles.checkLinha}>
                      <input
                        type="checkbox"
                        checked={form.instagramPublico}
                        onChange={(e) => form.setInstagramPublico(e.target.checked)}
                        disabled={ocupado}
                      />
                      {COPY.instagramPublicoLabel}
                    </label>
                  </>
                ) : null
              }
            />
            {mochilinha || organizador ? null : (
              <SeletorRitmoHabitual
                valor={form.pilotagem}
                onChange={form.setPilotagem}
                erro={form.erros.pilotagem}
                desabilitado={ocupado}
              />
            )}
            {form.erroGeral ? (
              <p className={styles.erroGeral} role="alert">
                <span className="material-symbols-outlined" aria-hidden>
                  warning
                </span>
                {form.erroGeral}
              </p>
            ) : null}
            <BotaoConcluir
              valido={form.valido}
              ocupado={ocupado}
              rodape={
                organizador
                  ? COPY.rodapeOrganizador
                  : mochilinha
                    ? COPY.rodapeMochilinha
                    : COPY.rodape
              }
              rotulo={organizador ? COPY.ctaOrganizador : undefined}
            />
          </>
        )}
      </form>
    </>
  );
};
