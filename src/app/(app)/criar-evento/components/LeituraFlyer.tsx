"use client";

import type { useLerFlyer } from "../hooks/useLerFlyer";
import styles from "../criar-evento.module.css";

type Props = {
  leitura: ReturnType<typeof useLerFlyer>;
  /** Há imagem escolhida: "Ler de novo" só faz sentido com ela. */
  temImagem: boolean;
  onLerDeNovo: () => void;
  desabilitado?: boolean;
};

/** SPEC 091 AP10 — marca visual "confira" em cada campo que a leitura do flyer preencheu. */
export const MarcaConfira = ({
  ativo,
  children,
}: {
  ativo: boolean;
  children: React.ReactNode;
}) =>
  ativo ? (
    <div className={styles.marcaConfira} data-confira>
      <span className={styles.marcaConfiraTag}>Confira</span>
      {children}
    </div>
  ) : (
    <>{children}</>
  );

/**
 * SPEC 091 AP10 — estado da leitura do flyer: legenda opcional, o que foi
 * preenchido ("confira"), aviso de fora do Sul e falhas.
 */
export const LeituraFlyer = ({ leitura, temImagem, onLerDeNovo, desabilitado }: Props) => (
  <div className={styles.leituraFlyer}>
    <details className={styles.legendaFlyer}>
      <summary>Colar a legenda do Instagram (opcional)</summary>
      <textarea
        value={leitura.legenda}
        onChange={(e) => leitura.setLegenda(e.target.value)}
        placeholder="Cole aqui para o app achar o link do ingresso"
        maxLength={2000}
        disabled={desabilitado}
        aria-label="Legenda do Instagram"
      />
    </details>
    {leitura.estado === "lendo" ? (
      <p className={styles.statusFlyer} role="status">
        <span className="material-symbols-outlined" aria-hidden>
          autorenew
        </span>
        Lendo o flyer…
      </p>
    ) : null}
    {leitura.estado === "falhou" && leitura.mensagem ? (
      <p className={styles.avisoFlyer} role="alert">
        {leitura.mensagem}
      </p>
    ) : null}
    {leitura.estado === "lido" ? (
      <>
        <p className={styles.statusFlyer} role="status">
          {leitura.conferir.length > 0
            ? "Preenchi pelo flyer. Confira antes de publicar:"
            : "Não achei nada novo no flyer. Preencha à mão."}
        </p>
        {leitura.conferir.length > 0 ? (
          <ul className={styles.chipsConfira}>
            {leitura.conferir.map((item) => (
              <li key={item} className={styles.chipConfira}>
                {item}
              </li>
            ))}
          </ul>
        ) : null}
      </>
    ) : null}
    {leitura.avisoForaDoSul ? (
      <p className={styles.avisoFlyer} role="alert">
        {leitura.avisoForaDoSul}
      </p>
    ) : null}
    {temImagem && leitura.estado !== "ocioso" && leitura.estado !== "lendo" && leitura.legenda.trim() ? (
      <button
        type="button"
        className={styles.botaoLerDeNovo}
        onClick={onLerDeNovo}
        disabled={desabilitado}
      >
        Ler de novo com a legenda
      </button>
    ) : null}
  </div>
);
