"use client";

import { useEffect, useState, type FormEvent } from "react";
import { FolhaConfirmar } from "@/app/(app)/motoclubes/components/Comuns";
import { dataRole } from "@/lib/motoclube";
import type { AnexoAviso, EstadoChatClube } from "@/types/motoclube";
import { clubeChatService } from "../services/clube-chat.service";
import mensagens from "@/app/(app)/mensagens/mensagens.module.css";
import styles from "../chat-clube.module.css";

const LIMITE = 1000;

type Props = {
  clubeId: string;
  estado: EstadoChatClube;
  enviando: boolean;
  erro: string | null;
  onEnviar: (
    tipo: "normal" | "aviso",
    texto: string,
    anexo?: { tipo: "role" | "evento"; id: string },
  ) => Promise<boolean>;
};

/** SPEC 086 §7.6 — rodapé: faixa (sem permissão), campo, ou campo com seletor Mensagem | AVISO. */
export const CaixaEnvioClube = ({ clubeId, estado, enviando, erro, onEnviar }: Props) => {
  const [texto, setTexto] = useState("");
  const [modoAviso, setModoAviso] = useState(false);
  const [anexo, setAnexo] = useState<AnexoAviso | null>(null);
  const [escolhendo, setEscolhendo] = useState(false);
  const [opcoes, setOpcoes] = useState<AnexoAviso[] | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const vazio = !texto.trim();

  useEffect(() => {
    if (!escolhendo || opcoes) return;
    void clubeChatService
      .anexos(clubeId)
      .then((r) => setOpcoes(r.itens))
      .catch(() => setOpcoes([]));
  }, [escolhendo, opcoes, clubeId]);

  if (estado.arquivado) {
    return <p className={styles.faixaRodape}>Este clube foi arquivado</p>;
  }
  if (!estado.podeEscrever) {
    return <p className={styles.faixaRodape}>Só a diretoria envia mensagens aqui</p>;
  }

  const aviso = modoAviso && estado.podeAvisar;

  const enviar = async () => {
    const ok = await onEnviar(
      aviso ? "aviso" : "normal",
      texto,
      aviso && anexo ? { tipo: anexo.tipo, id: anexo.id } : undefined,
    );
    if (ok) {
      setTexto("");
      setAnexo(null);
      setModoAviso(false);
    }
    setConfirmando(false);
  };

  const aoEnviar = (e: FormEvent) => {
    e.preventDefault();
    if (vazio || enviando) return;
    if (aviso) setConfirmando(true);
    else void enviar();
  };

  return (
    <form
      className={`${mensagens.caixaEnvio} ${aviso ? styles.caixaAviso : ""}`}
      onSubmit={aoEnviar}
    >
      {erro ? (
        <p className={mensagens.erroEnvio} role="alert">
          {erro}
        </p>
      ) : null}
      {estado.podeAvisar ? (
        <div className={styles.seletor} role="tablist" aria-label="Tipo de mensagem">
          <button
            type="button"
            role="tab"
            aria-selected={!aviso}
            className={`${styles.seletorOpcao} ${!aviso ? styles.seletorAtivo : ""}`}
            onClick={() => setModoAviso(false)}
          >
            Mensagem
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aviso}
            className={`${styles.seletorOpcao} ${aviso ? styles.seletorAviso : ""}`}
            onClick={() => setModoAviso(true)}
          >
            ⚠️ AVISO
          </button>
        </div>
      ) : null}
      {aviso ? (
        <div className={styles.anexarLinha}>
          {anexo ? (
            <span className={styles.anexoEscolhido}>
              {anexo.tipo === "role" ? "Rolê" : "Evento"}: {anexo.titulo}
              <button type="button" aria-label="Tirar anexo" onClick={() => setAnexo(null)}>
                ×
              </button>
            </span>
          ) : (
            <button type="button" className={styles.botaoAnexar} onClick={() => setEscolhendo(true)}>
              <span className="material-symbols-outlined" aria-hidden>
                attach_file
              </span>
              Anexar rolê/evento
            </button>
          )}
        </div>
      ) : null}
      <div className={mensagens.caixaEnvioLinha}>
        <textarea
          className={`${mensagens.campoMensagem} ${aviso ? styles.campoAviso : ""}`}
          value={texto}
          rows={1}
          maxLength={LIMITE}
          placeholder={aviso ? "Escreva o aviso" : "Mensagem"}
          aria-label={aviso ? "Aviso" : "Mensagem"}
          enterKeyHint="send"
          onChange={(e) => setTexto(e.target.value)}
        />
        <button
          type="submit"
          className={`${mensagens.botaoEnviar} ${aviso ? styles.botaoEnviarAviso : ""}`}
          aria-label={aviso ? "Enviar aviso" : "Enviar"}
          disabled={vazio || enviando}
        >
          <span className="material-symbols-outlined" aria-hidden>
            {aviso ? "campaign" : "send"}
          </span>
        </button>
      </div>

      {escolhendo ? (
        <FolhaConfirmar
          titulo="Anexar ao aviso"
          texto="Rolês e eventos futuros do clube."
          confirmar="Fechar"
          onConfirmar={() => setEscolhendo(false)}
          onFechar={() => setEscolhendo(false)}
        >
          {opcoes === null ? (
            <p>Carregando…</p>
          ) : opcoes.length === 0 ? (
            <p>Nenhum rolê ou evento futuro do clube.</p>
          ) : (
            <ul className={styles.opcoesAnexo}>
              {opcoes.map((o) => (
                <li key={`${o.tipo}-${o.id}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setAnexo(o);
                      setEscolhendo(false);
                    }}
                  >
                    <strong>{o.tipo === "role" ? "Rolê" : "Evento"}</strong> {o.titulo}
                    <span>{dataRole(o.data)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </FolhaConfirmar>
      ) : null}
      {confirmando ? (
        <FolhaConfirmar
          titulo="Enviar aviso?"
          texto="Todos os membros vão receber um alerta."
          confirmar="Enviar aviso"
          ocupado={enviando}
          onConfirmar={() => void enviar()}
          onFechar={() => setConfirmando(false)}
        />
      ) : null}
    </form>
  );
};
