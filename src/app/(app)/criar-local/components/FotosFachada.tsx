"use client";

import { EscolhaCameraGaleria } from "@/components/fotos/EscolhaCameraGaleria";
import { LIMITE_FOTOS_LOCAL } from "@/lib/fotos-local";
import type { FotoPendente } from "../hooks/useFotosFachada";
import styles from "../criar-local.module.css";

type Props = {
  fotos: FotoPendente[];
  podeAnexar: boolean;
  servico?: boolean;
  erro?: string;
  desabilitado?: boolean;
  onAdicionar: (arquivos: readonly File[]) => void;
  onRemover: (id: string) => void;
};

export const FotosFachada = ({
  fotos,
  podeAnexar,
  erro,
  desabilitado,
  onAdicionar,
  onRemover,
  servico = false,
}: Props) => {
  const erroId = "fotos-fachada-erro";

  return (
    <div className={`${styles.cartao} ${erro ? styles.cartaoErro : ""}`}>
      <div className={styles.labelLinha}>
        <span className={styles.label}>{servico ? "Fotos do serviço" : "Fotos do local"}</span>
        <span className={styles.hintOpcional}>
          {fotos.length}/{LIMITE_FOTOS_LOCAL} · recomendado
        </span>
      </div>

      {fotos.length === 0 ? (
        <div className={`${styles.dropzone} ${styles.dropzoneEscolha}`} aria-invalid={Boolean(erro)} aria-describedby={erro ? erroId : undefined}>
          <span className={`material-symbols-outlined ${styles.dropzoneIcone}`} aria-hidden>
            add_a_photo
          </span>
          <span className={styles.dropzoneTitulo}>{servico ? "Anexe fotos do serviço" : "Anexe fotos do local"}</span>
          <span className={styles.dropzoneHint}>Até 5. A primeira vira a capa</span>
          <EscolhaCameraGaleria
            multiple
            rotuloDe="do local"
            desabilitado={desabilitado || !podeAnexar}
            onArquivos={onAdicionar}
          />
        </div>
      ) : (
        <div className={styles.gradeFotos}>
          {fotos.map((foto, indice) => (
            <div key={foto.id} className={styles.slotFoto}>
              <img src={foto.previewUrl} alt="" className={styles.slotFotoImg} />
              {indice === 0 ? <span className={styles.seloCapa}>Capa</span> : null}
              <button
                type="button"
                className={styles.botaoRemoverMini}
                aria-label={`Remover foto ${indice + 1}`}
                onClick={() => onRemover(foto.id)}
                disabled={desabilitado}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  close
                </span>
              </button>
            </div>
          ))}
          {podeAnexar ? (
            <div className={styles.slotAnexarEscolha}>
              <EscolhaCameraGaleria
                multiple
                compacto
                rotuloDe="do local"
                desabilitado={desabilitado}
                onArquivos={onAdicionar}
              />
            </div>
          ) : null}
        </div>
      )}

      {erro ? (
        <p id={erroId} className={styles.erroCampo} role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
};
