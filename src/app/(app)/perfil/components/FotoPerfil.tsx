"use client";

import { Foto } from "@/components/fotos/Foto";
import { EscolhaCameraGaleria } from "@/components/fotos/EscolhaCameraGaleria";
import styles from "../perfil.module.css";

type Props = {
  previewUrl: string;
  nome: string;
  erro?: string;
  desabilitado?: boolean;
  onSelecionar: (file: File | undefined) => void;
};

/** SPEC 092 AM13 — foto de perfil com dois botões: Câmera (frontal) e Galeria. */
export const FotoPerfil = ({ previewUrl, nome, erro, desabilitado, onSelecionar }: Props) => (
  <div className={styles.fotoBloco}>
    <div className={styles.avatarAnel}>
      {previewUrl ? (
        <Foto
          src={previewUrl}
          tamanho="media"
          alt={nome ? `Foto de ${nome}` : "Foto de perfil"}
          className={styles.avatarImagem}
          referrerPolicy="no-referrer"
        />
      ) : (
        <span className={styles.avatarPlaceholder} aria-hidden>
          <span className="material-symbols-outlined">person</span>
        </span>
      )}
    </div>

    <div className={styles.botoesFoto}>
      <EscolhaCameraGaleria
        camera="user"
        compacto
        rotuloDe="de perfil"
        desabilitado={desabilitado}
        onArquivos={(arquivos) => onSelecionar(arquivos[0])}
      />
    </div>

    {erro ? (
      <p id="foto-erro" className={styles.erroCampo} role="alert">
        {erro}
      </p>
    ) : null}
  </div>
);
