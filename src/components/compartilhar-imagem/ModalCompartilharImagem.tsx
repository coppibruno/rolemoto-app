"use client";

import { useFocoModal } from "@/hooks/useFocoModal";
import styles from "./modal-compartilhar-imagem.module.css";

export type TextosModalCompartilharImagem = {
  titulo: string;
  preparando: string;
  altPreview: string;
  compartilhar: string;
  salvar: string;
  fechar: string;
};

type AcaoExtra = {
  rotulo: string;
  icone: string;
  onClick: () => void;
};

type Props = {
  textos: TextosModalCompartilharImagem;
  previewUrl: string | null;
  /** A imagem não ficou pronta: no lugar da prévia, a mensagem e o botão de tentar de novo. */
  erro?: { mensagem: string; onTentar: () => void } | null;
  ocupado: boolean;
  onCompartilhar: () => void;
  onSalvar: () => void;
  onFechar: () => void;
  /** Ação além da imagem (ex.: mandar só o link do convite). */
  acaoExtra?: AcaoExtra;
  /** Linha curta abaixo da prévia (ex.: como pôr o link no story). */
  dica?: string;
};

/** Prévia da imagem 9:16 com Compartilhar (menu nativo: Instagram, WhatsApp…) e Salvar. */
export const ModalCompartilharImagem = ({
  textos,
  previewUrl,
  erro,
  ocupado,
  onCompartilhar,
  onSalvar,
  onFechar,
  acaoExtra,
  dica,
}: Props) => {
  const cartaoRef = useFocoModal(onFechar);
  const bloqueado = ocupado || !previewUrl;

  return (
    <div className={styles.overlay} onClick={onFechar}>
      <div
        ref={cartaoRef}
        className={styles.cartao}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-compartilhar"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="titulo-modal-compartilhar" className={styles.titulo}>
          {textos.titulo}
        </h2>
        <div className={styles.preview} aria-busy={!previewUrl && !erro}>
          {previewUrl ? (
            <img src={previewUrl} alt={textos.altPreview} className={styles.imagem} />
          ) : erro ? (
            <span className={styles.falha} role="alert">
              {erro.mensagem}
              <button type="button" className={styles.botaoContorno} onClick={erro.onTentar}>
                Tentar de novo
              </button>
            </span>
          ) : (
            <span className={styles.preparando}>{textos.preparando}</span>
          )}
        </div>
        {dica ? <p className={styles.dica}>{dica}</p> : null}
        <div className={styles.acoes}>
          <button
            type="button"
            className={styles.botaoPrimario}
            onClick={onCompartilhar}
            disabled={bloqueado}
            data-foco-inicial
          >
            <span className="material-symbols-outlined" aria-hidden>
              share
            </span>
            {textos.compartilhar}
          </button>
          <button
            type="button"
            className={styles.botaoContorno}
            onClick={onSalvar}
            disabled={bloqueado}
          >
            <span className="material-symbols-outlined" aria-hidden>
              download
            </span>
            {textos.salvar}
          </button>
          {acaoExtra ? (
            <button type="button" className={styles.botaoTexto} onClick={acaoExtra.onClick}>
              <span className="material-symbols-outlined" aria-hidden>
                {acaoExtra.icone}
              </span>
              {acaoExtra.rotulo}
            </button>
          ) : null}
          <button type="button" className={styles.botaoSecundario} onClick={onFechar}>
            {textos.fechar}
          </button>
        </div>
      </div>
    </div>
  );
};
