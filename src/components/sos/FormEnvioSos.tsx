"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { sosService } from "@/app/(app)/services/sos.service";
import type { RespostaEnviarSos, TipoSos } from "@/types/sos";
import { COPY_SOS, MENSAGEM_MAX, OPCOES_SOS } from "./constants";
import { obterPosicaoAtual } from "./obter-posicao";
import styles from "./sos.module.css";

type Props = {
  roleId: string;
  onEnviado: (resposta: RespostaEnviarSos) => void;
};

type Fase = "parado" | "posicao" | "enviando";

/**
 * SPEC 073 (SOS6) — folha de envio: tipo em cartões grandes (uso com luva),
 * mensagem opcional e o aviso de localização sempre visível antes do botão.
 */
export const FormEnvioSos = ({ roleId, onEnviado }: Props) => {
  const [tipo, setTipo] = useState<TipoSos | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [fase, setFase] = useState<Fase>("parado");
  const [erro, setErro] = useState<string | null>(null);

  const ocupado = fase !== "parado";

  const enviar = async () => {
    if (!tipo || ocupado) return;
    setErro(null);
    setFase("posicao");
    const posicao = await obterPosicaoAtual();
    setFase("enviando");
    try {
      const resposta = await sosService.enviar(roleId, {
        tipo,
        mensagem: mensagem.trim() || undefined,
        ...(posicao ?? {}),
      });
      onEnviado(resposta);
    } catch (falha) {
      console.error(falha);
      setErro(falha instanceof ApiError ? falha.message : COPY_SOS.erroEnviar);
    } finally {
      setFase("parado");
    }
  };

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        void enviar();
      }}
    >
      <fieldset className={styles.fieldset} disabled={ocupado}>
        <legend className={styles.legenda}>{COPY_SOS.escolhaTipo}</legend>
        <div className={styles.cartoes}>
          {OPCOES_SOS.map((opcao) => (
            <button
              key={opcao.tipo}
              type="button"
              className={`${styles.cartao} ${tipo === opcao.tipo ? styles.cartaoAtivo : ""}`}
              aria-pressed={tipo === opcao.tipo}
              onClick={() => setTipo(opcao.tipo)}
            >
              <span className="material-symbols-outlined" aria-hidden>
                {opcao.icone}
              </span>
              {opcao.rotulo}
            </button>
          ))}
        </div>
      </fieldset>

      <label className={styles.campo}>
        <span className={styles.campoRotulo}>{COPY_SOS.mensagem}</span>
        <textarea
          className={styles.textarea}
          value={mensagem}
          maxLength={MENSAGEM_MAX}
          rows={3}
          placeholder={COPY_SOS.placeholder}
          disabled={ocupado}
          onChange={(e) => setMensagem(e.target.value)}
        />
        <span className={styles.contador}>
          {mensagem.length}/{MENSAGEM_MAX}
        </span>
      </label>

      <p className={styles.aviso} role="note">
        <span className="material-symbols-outlined" aria-hidden>
          my_location
        </span>
        {COPY_SOS.avisoLocalizacao}
      </p>

      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}

      <button type="submit" className={styles.botaoEnviar} disabled={!tipo || ocupado}>
        <span className="material-symbols-outlined" aria-hidden>
          sos
        </span>
        {fase === "posicao"
          ? COPY_SOS.obtendoPosicao
          : fase === "enviando"
            ? COPY_SOS.enviando
            : COPY_SOS.enviar}
      </button>

      <div className={styles.discagens}>
        <a className={styles.discar} href="tel:192">
          <span className="material-symbols-outlined" aria-hidden>
            call
          </span>
          {COPY_SOS.ligar192}
          <span className={styles.discarDica}>{COPY_SOS.dica192}</span>
        </a>
        <a className={styles.discar} href="tel:190">
          <span className="material-symbols-outlined" aria-hidden>
            call
          </span>
          {COPY_SOS.ligar190}
          <span className={styles.discarDica}>{COPY_SOS.dica190}</span>
        </a>
      </div>
    </form>
  );
};
