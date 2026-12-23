"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ModalCompartilharImagem } from "@/components/compartilhar-imagem/ModalCompartilharImagem";
import { useCamadaCheia } from "@/app/(app)/stories/camada-cheia";
import { AVISO } from "@/lib/compartilhar/resultado";
import { ROTULO_TIPO } from "@/lib/compartilhar/tipos";
import type { ControleCompartilhar } from "./useCompartilhar";
import styles from "./folha-compartilhar.module.css";

const TEXTOS_IMAGEM = {
  titulo: "Imagem para story",
  preparando: "Preparando imagem…",
  altPreview: "Prévia da imagem para o story",
  compartilhar: "Compartilhar imagem",
  salvar: "Salvar no celular",
  fechar: "Fechar",
} as const;

const DICA_LINK_STORY =
  "O link é copiado junto. No story do Instagram, use o adesivo “Link” e cole.";

type Props = {
  controle: ControleCompartilhar;
  /** Ações a mais, entre Enviar e as demais (ex.: "Compartilhar no meu story" do feed). */
  acoesExtras?: ReactNode;
};

export type OpcaoFolhaProps = {
  icone: string;
  rotulo: string;
  sub?: string;
  disabled?: boolean;
  onClick: () => void;
};

export const OpcaoFolha = ({ icone, rotulo, sub, disabled, onClick }: OpcaoFolhaProps) => (
  <li>
    <button type="button" className={styles.opcao} disabled={disabled} onClick={onClick}>
      <span className="material-symbols-outlined" aria-hidden>
        {icone}
      </span>
      <span className={styles.opcaoTexto}>
        {rotulo}
        {sub ? <small>{sub}</small> : null}
      </span>
    </button>
  </li>
);

/**
 * SPEC 094 CP1 — a folha de compartilhar: Enviar, Copiar link e Imagem para story
 * (em telemetria e desbravado, Salvar no celular no lugar da imagem para story).
 */
export const FolhaCompartilhar = ({ controle, acoesExtras }: Props) => {
  const c = controle;
  const [montado, setMontado] = useState(false);
  useCamadaCheia(c.aberta);

  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    if (!c.aberta) return;
    const aoEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") c.fechar();
    };
    document.addEventListener("keydown", aoEsc);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", aoEsc);
      document.body.style.overflow = anterior;
    };
  }, [c.aberta, c.fechar]);

  if (!montado || !c.params) return null;
  const rotulo = ROTULO_TIPO[c.params.tipo];

  return createPortal(
    // O portal continua na árvore do React: o clique não pode subir até o card.
    <div onClick={(e) => e.stopPropagation()}>
      {c.aberta ? (
        <>
          <button type="button" className={styles.fundo} aria-label="Fechar" onClick={c.fechar} />
          <div
            className={styles.folha}
            role="dialog"
            aria-modal="true"
            aria-label={`Compartilhar ${rotulo}`}
          >
            <button type="button" className={styles.alca} aria-label="Fechar" onClick={c.fechar} />
            <h2 className={styles.titulo}>Compartilhar</h2>
            {c.modoConteudo && c.haImagem ? (
              <div className={styles.previa} aria-busy={!c.previewUrl && !c.erroImagem}>
                {c.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.previewUrl} alt={TEXTOS_IMAGEM.altPreview} />
                ) : c.erroImagem ? (
                  <button type="button" className={styles.previaFalha} onClick={c.tentarImagem}>
                    {AVISO.erroImagem}. <strong>Tentar de novo</strong>
                  </button>
                ) : (
                  <span className={styles.previaPreparando}>{TEXTOS_IMAGEM.preparando}</span>
                )}
              </div>
            ) : null}
            <ul className={styles.opcoes}>
              <OpcaoFolha
                icone="ios_share"
                rotulo="Enviar"
                disabled={c.ocupado || (c.modoConteudo && c.haImagem && !c.previewUrl)}
                onClick={() => void c.enviar()}
              />
              {acoesExtras}
              {c.modoConteudo && c.haImagem ? (
                <OpcaoFolha
                  icone="download"
                  rotulo="Salvar no celular"
                  disabled={c.ocupado || !c.previewUrl}
                  onClick={() => void c.salvarNoCelular()}
                />
              ) : null}
              <OpcaoFolha icone="link" rotulo="Copiar link" onClick={() => void c.copiarLink()} />
              {!c.modoConteudo && c.haImagem ? (
                <OpcaoFolha icone="auto_stories" rotulo="Imagem para story" onClick={c.abrirImagem} />
              ) : null}
            </ul>
          </div>
        </>
      ) : null}
      {c.imagemAberta ? (
        <ModalCompartilharImagem
          textos={TEXTOS_IMAGEM}
          previewUrl={c.previewUrl}
          erro={c.erroImagem ? { mensagem: AVISO.erroImagem, onTentar: c.tentarImagem } : null}
          ocupado={c.ocupado}
          dica={DICA_LINK_STORY}
          onCompartilhar={() => void c.compartilharImagem()}
          onSalvar={() => void c.salvarImagem()}
          onFechar={c.fecharImagem}
          acaoExtra={{
            rotulo: "Copiar link",
            icone: "link",
            onClick: () => void c.copiarLink(),
          }}
        />
      ) : null}
      {c.feedback ? (
        <p className={styles.toast} role="status">
          {c.feedback}
        </p>
      ) : null}
    </div>,
    document.body,
  );
};
