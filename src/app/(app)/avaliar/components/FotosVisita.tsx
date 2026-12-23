"use client";

import { Foto } from "@/components/fotos/Foto";
import { EscolhaCameraGaleria } from "@/components/fotos/EscolhaCameraGaleria";
import type { FotoPendente } from "../hooks/useFotosVisita";
import {
  LABEL_FOTOS,
  LABEL_FOTOS_LIMITE,
  LIMITE_FOTOS,
} from "../constants";
import styles from "../avaliar.module.css";

type Props = {
  titulo?: string;
  fotos: FotoPendente[];
  urlsRemotas?: string[];
  podeAnexar: boolean;
  erroFoto: string | null;
  /** Sem uso: a escolha agora é do `EscolhaCameraGaleria` (SPEC 092 AM13). */
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onAnexar: (arquivos: readonly File[]) => void;
  onRemover: (id: string) => void;
  onRemoverRemota?: (url: string) => void;
  onAbrirSeletor?: () => void;
};

export const FotosVisita = ({
  titulo = LABEL_FOTOS,
  fotos,
  urlsRemotas = [],
  podeAnexar,
  erroFoto,
  onAnexar,
  onRemover,
  onRemoverRemota,
}: Props) => {
  return (
    <section className={styles.blocoFotos}>
      <div className={styles.blocoTopo}>
        <h3 className={styles.blocoTitulo}>
          <span className="material-symbols-outlined" aria-hidden>
            photo_camera
          </span>
          {titulo}
        </h3>
        <span className={styles.contador}>{LABEL_FOTOS_LIMITE}</span>
      </div>
      <div className={styles.gridFotos}>
        {urlsRemotas.map((url, indice) => (
          <div key={url} className={styles.slotFoto}>
            <Foto src={url} tamanho="media" alt="" className={styles.slotFotoImg} />
            {onRemoverRemota ? (
              <button
                type="button"
                className={styles.botaoRemoverFoto}
                aria-label={`Remover foto ${indice + 1}`}
                onClick={() => onRemoverRemota(url)}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  close
                </span>
              </button>
            ) : null}
          </div>
        ))}
        {fotos.map((foto, indice) => (
          <div key={foto.id} className={styles.slotFoto}>
            <img
              src={foto.previewUrl}
              alt=""
              className={styles.slotFotoImg}
            />
            <button
              type="button"
              className={styles.botaoRemoverFoto}
              aria-label={`Remover foto ${indice + 1}`}
              onClick={() => onRemover(foto.id)}
            >
              <span className="material-symbols-outlined" aria-hidden>
                close
              </span>
            </button>
          </div>
        ))}
      </div>
      {podeAnexar ? (
        <EscolhaCameraGaleria
          multiple
          rotuloDe="da visita"
          onArquivos={onAnexar}
        />
      ) : null}
      {erroFoto ? (
        <p className={styles.erroFoto} role="alert">
          {erroFoto}
        </p>
      ) : null}
    </section>
  );
};
