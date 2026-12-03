"use client";

import { useFormularioPrimeiroAcesso } from "../hooks/useFormularioPrimeiroAcesso";
import { BlocoFotoPerfil } from "./BlocoFotoPerfil";
import { BotaoConcluir } from "./BotaoConcluir";
import { CabecalhoOnboarding } from "./CabecalhoOnboarding";
import { EscolhaTipoConta } from "./EscolhaTipoConta";
import { PassoEscolherPiloto } from "./PassoEscolherPiloto";
import { SecaoDadosPiloto } from "./SecaoDadosPiloto";
import { SeletorRitmoHabitual } from "./SeletorRitmoHabitual";
import { COPY } from "../constants";
import styles from "../primeiro-acesso.module.css";

export const FormularioPrimeiroAcesso = ({ next }: { next: string | null }) => {
  const form = useFormularioPrimeiroAcesso(next);
  const ocupado = form.salvando || form.concluido;
  const mochilinha = form.tipoConta === "mochilinha";

  if (form.escolhendoPiloto) {
    return <PassoEscolherPiloto onConcluir={form.concluir} />;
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
              inputRef={form.foto.inputRef}
              onAbrirSeletor={form.foto.abrirSeletor}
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
              mostrarMoto={!mochilinha}
            />
            {mochilinha ? null : (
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
              rodape={mochilinha ? COPY.rodapeMochilinha : COPY.rodape}
            />
          </>
        )}
      </form>
    </>
  );
};
