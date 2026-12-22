"use client";

import { useRef } from "react";
import type { ChangeEvent } from "react";
import styles from "./escolha-camera-galeria.module.css";

type Props = {
  /** Recebe os arquivos escolhidos (um só quando `multiple` é falso). */
  onArquivos: (arquivos: File[]) => void;
  multiple?: boolean;
  desabilitado?: boolean;
  /** `user` = câmera frontal (foto de perfil); `environment` = traseira. */
  camera?: "user" | "environment";
  /** Botões menores, para caber ao lado de uma prévia. */
  compacto?: boolean;
  /** Sufixo dos rótulos de acessibilidade ("de perfil", "do local"). */
  rotuloDe?: string;
  /** Formatos aceitos na Galeria (a câmera sempre devolve JPEG). */
  accept?: string;
};

/** SPEC 092 AM13 — dois botões, Câmera (`capture`) e Galeria, em vez de um seletor só. */
export const EscolhaCameraGaleria = ({
  onArquivos,
  multiple = false,
  desabilitado,
  camera = "environment",
  compacto,
  rotuloDe = "",
  accept = "image/jpeg,image/png",
}: Props) => {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galeriaRef = useRef<HTMLInputElement>(null);

  const aoMudar = (e: ChangeEvent<HTMLInputElement>) => {
    const lista = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (lista.length > 0) onArquivos(lista);
  };
  const sufixo = rotuloDe ? ` ${rotuloDe}` : "";

  return (
    <div className={`${styles.linha} ${compacto ? styles.compacto : ""}`}>
      <button
        type="button"
        className={styles.botao}
        onClick={() => cameraRef.current?.click()}
        disabled={desabilitado}
        aria-label={`Tirar foto com a câmera${sufixo}`}
      >
        <span className="material-symbols-outlined" aria-hidden>
          photo_camera
        </span>
        Câmera
      </button>
      <button
        type="button"
        className={styles.botao}
        onClick={() => galeriaRef.current?.click()}
        disabled={desabilitado}
        aria-label={`Escolher foto da galeria${sufixo}`}
      >
        <span className="material-symbols-outlined" aria-hidden>
          photo_library
        </span>
        Galeria
      </button>
      <input
        ref={cameraRef}
        type="file"
        // Tem de ser exatamente `image/*`: com outro valor o WebView do Android
        // ignora o `capture` e abre a galeria. A câmera sempre devolve JPEG.
        accept="image/*"
        capture={camera}
        className={styles.input}
        onChange={aoMudar}
        disabled={desabilitado}
        tabIndex={-1}
        aria-hidden
      />
      <input
        ref={galeriaRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className={styles.input}
        onChange={aoMudar}
        disabled={desabilitado}
        tabIndex={-1}
        aria-hidden
      />
    </div>
  );
};
