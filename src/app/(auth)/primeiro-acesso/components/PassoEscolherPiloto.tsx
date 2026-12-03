"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import type { RelacaoMochilinha } from "@/types/vinculo-mochilinha";
import { EscolherPiloto } from "@/app/(app)/perfil/mochilinha/components/EscolherPiloto";
import { mochilinhaService } from "@/app/(app)/perfil/mochilinha/services/mochilinha.service";
import { COPY } from "../constants";
import styles from "../primeiro-acesso.module.css";

type Props = {
  onConcluir: () => Promise<void>;
};

/** SPEC 070 — depois de criar a conta mochilinha: "Escolher piloto agora" ou "Depois". */
export const PassoEscolherPiloto = ({ onConcluir }: Props) => {
  const [ocupado, setOcupado] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const enviar = async (pilotoId: string, relacao: RelacaoMochilinha) => {
    setOcupado(true);
    setErro(null);
    try {
      await mochilinhaService.pedir(pilotoId, relacao);
      setEnviado(true);
      return true;
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : COPY.erroGenerico);
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const sair = async () => {
    setOcupado(true);
    await onConcluir();
  };

  return (
    <div className={styles.formulario}>
      <header className={styles.cabecalho}>
        <h1 className={styles.titulo}>{COPY.pilotoTitulo}</h1>
        <p className={styles.subtitulo}>{enviado ? COPY.pilotoEnviado : COPY.pilotoSubtitulo}</p>
      </header>
      {enviado ? null : <EscolherPiloto onEnviar={enviar} ocupado={ocupado} />}
      {erro ? (
        <p className={styles.erroGeral} role="alert">
          <span className="material-symbols-outlined" aria-hidden>
            warning
          </span>
          {erro}
        </p>
      ) : null}
      <div className={styles.ctaBloco}>
        <button
          type="button"
          className={styles.botaoConcluir}
          onClick={() => void sair()}
          disabled={ocupado}
        >
          {enviado ? COPY.pilotoContinuar : COPY.pilotoDepois}
        </button>
      </div>
    </div>
  );
};
