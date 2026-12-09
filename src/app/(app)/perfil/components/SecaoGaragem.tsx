"use client";

import { SeletorTipoMoto } from "@/components/perfil/SeletorTipoMoto";
import type { TipoConta, TipoMoto } from "@/types/user";
import { COPY_TIPO_CONTA } from "../constants";
import { CampoTexto } from "./CampoTexto";
import { ToggleGarupa } from "./ToggleGarupa";
import styles from "../perfil.module.css";

type Props = {
  moto: string;
  tipoMoto: TipoMoto | null;
  garupaFrequente: boolean;
  onMoto: (valor: string) => void;
  onTipoMoto: (valor: TipoMoto) => void;
  onGarupa: (valor: boolean) => void;
  /** SPEC 070 — mochilinha não tem moto nem garupa. */
  tipoConta: TipoConta;
  onTipoConta: (valor: TipoConta) => void;
  erroMoto?: string;
  erroTipoMoto?: string;
  desabilitado?: boolean;
};

export const SecaoGaragem = ({
  moto,
  tipoMoto,
  garupaFrequente,
  onMoto,
  onTipoMoto,
  onGarupa,
  tipoConta,
  onTipoConta,
  erroMoto,
  erroTipoMoto,
  desabilitado,
}: Props) => {
  if (tipoConta === "mochilinha") {
    return (
      <>
        <div className={styles.secaoCabecalho}>
          <span className={styles.secaoBarra} />
          <h2 className={styles.secaoTitulo}>{COPY_TIPO_CONTA.tituloMochilinha}</h2>
        </div>
        <div className={styles.garupaLinha}>
          <div className={styles.garupaTextos}>
            <span className={styles.garupaLabel}>{COPY_TIPO_CONTA.souMochilinha}</span>
            <span className={styles.garupaHint}>{COPY_TIPO_CONTA.hintMochilinha}</span>
          </div>
          <button
            type="button"
            className={styles.botaoTipoConta}
            onClick={() => onTipoConta("piloto")}
            disabled={desabilitado}
          >
            <span className="material-symbols-outlined" aria-hidden>
              two_wheeler
            </span>
            {COPY_TIPO_CONTA.virarPiloto}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={styles.secaoCabecalho}>
        <span className={styles.secaoBarra} />
        <h2 className={styles.secaoTitulo}>Garagem</h2>
      </div>
      <CampoTexto
        id="moto"
        label="Modelo • Cilindrada • Ano"
        hint={tipoConta === "organizador" ? "opcional · se você também pilota" : "obrigatório"}
        hintDestaque={tipoConta !== "organizador"}
        icone="motorcycle"
        placeholder="Ex: Honda CB 650R 2022"
        valor={moto}
        onChange={onMoto}
        erro={erroMoto}
        desabilitado={desabilitado}
      />
      <SeletorTipoMoto
        valor={tipoMoto}
        onChange={onTipoMoto}
        erro={erroTipoMoto}
        desabilitado={desabilitado}
      />
      <div className={styles.garupaLinha}>
        <div className={styles.garupaTextos}>
          <span className={styles.garupaLabel}>Possui Garupa Frequente?</span>
          <span className={styles.garupaHint}>
            Os líderes consideram isso na logística do comboio.
          </span>
        </div>
        <ToggleGarupa
          valor={garupaFrequente}
          onChange={onGarupa}
          desabilitado={desabilitado}
        />
      </div>
      {tipoConta === "organizador" ? null : (
        <button
          type="button"
          className={styles.linkTipoConta}
          onClick={() => onTipoConta("mochilinha")}
          disabled={desabilitado}
        >
          {COPY_TIPO_CONTA.virarMochilinha}
        </button>
      )}
    </>
  );
};
