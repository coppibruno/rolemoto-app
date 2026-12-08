"use client";

import { CarrosselFotos } from "@/app/(app)/components/CarrosselFotos";
import type { CapturaFoto } from "@/app/(app)/stories/hooks/useCapturaFoto";
import { LIMITE_FOTOS_POST } from "@/types/post-foto";
import styles from "../nova-foto.module.css";

type Props = {
  previews: string[];
  captura: CapturaFoto;
  podeAdicionar: boolean;
  travado: boolean;
  onRemover: (indice: number) => void;
  onTornarCapa: (indice: number) => void;
};

/** Prévia em carrossel + tira de miniaturas: tirar, virar capa, adicionar mais. */
export const FotosSelecionadas = ({
  previews,
  captura,
  podeAdicionar,
  travado,
  onRemover,
  onTornarCapa,
}: Props) => {
  const pendentes = captura.pendentes;
  return (
    <div className={styles.selecionadas}>
      {previews.length > 0 ? (
        <CarrosselFotos
          // Nova capa: volta para a primeira foto, que é a que muda.
          key={previews[0]}
          fotos={previews}
          alt="Prévia da foto"
          ajuste="contain"
          preguicoso={false}
          className={styles.previaCarrossel}
        />
      ) : (
        <div
          className={`${styles.previaCarrossel} ${styles.previaCarregando}`}
          role="status"
        >
          <span className={styles.girando} aria-hidden />
          <span>
            Preparando {pendentes > 1 ? `${pendentes} fotos` : "a foto"}…
          </span>
        </div>
      )}
      <div className={styles.tiraCabecalho}>
        <span>
          {pendentes > 0 && previews.length > 0
            ? `Preparando mais ${pendentes}…`
            : `${previews.length}/${LIMITE_FOTOS_POST} fotos`}
        </span>
        {previews.length > 1 ? (
          <span className={styles.dica}>Toque numa foto para virar a capa</span>
        ) : null}
      </div>
      <ul className={styles.tira}>
        {previews.map((url, i) => (
          <li key={url} className={styles.miniatura}>
            <button
              type="button"
              className={styles.miniaturaFoto}
              onClick={() => onTornarCapa(i)}
              disabled={travado || i === 0}
              aria-label={i === 0 ? "Capa" : `Tornar a foto ${i + 1} a capa`}
            >
              <img src={url} alt="" />
              {i === 0 && previews.length > 1 ? (
                <span className={styles.selo}>Capa</span>
              ) : null}
            </button>
            <button
              type="button"
              className={styles.tirarFoto}
              onClick={() => onRemover(i)}
              disabled={travado}
              aria-label={`Tirar a foto ${i + 1}`}
            >
              <span className="material-symbols-outlined" aria-hidden>
                close
              </span>
            </button>
          </li>
        ))}
        {Array.from({ length: pendentes }, (_, i) => (
          <li key={`pendente-${i}`} className={styles.miniatura} aria-hidden>
            <span
              className={`${styles.miniaturaFoto} ${styles.miniaturaPendente}`}
            >
              <span className={styles.girando} />
            </span>
          </li>
        ))}
        {podeAdicionar && pendentes === 0 ? (
          <>
            <li>
              <button
                type="button"
                className={styles.adicionar}
                onClick={captura.abrirGaleria}
                disabled={travado || captura.preparando}
                aria-label="Adicionar fotos da galeria"
              >
                <span className="material-symbols-outlined" aria-hidden>
                  add_photo_alternate
                </span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className={styles.adicionar}
                onClick={captura.abrir}
                disabled={travado || captura.preparando}
                aria-label="Tirar outra foto"
              >
                <span className="material-symbols-outlined" aria-hidden>
                  photo_camera
                </span>
              </button>
            </li>
          </>
        ) : null}
      </ul>
    </div>
  );
};
